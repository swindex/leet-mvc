// @ts-nocheck
import './NumericKeyboardPage.scss';
// @ts-ignore
import template from './NumericKeyboardPage.html';
import { BasePage } from './../BasePage';
import { Injector } from "./../../core/Injector";
import { DOM } from '../../core/DOM';
import { Objects } from '../../core/Objects';
import { DeBouncer } from '../../core/DeBouncer';

export var NumericKeyboard = {
  isEnabled: false,
  isOpen: false,
  /** @type {NumericKeyboardPage} */
  _page: null,
  options: {
    /** 0 - Tall simple, 1 -Tall Full, 2 - short full */
    layout: 0,
    selectOnFocus: false,
    selectForeColor: 'white',
    selectBackColor: '#039be5',
    bodyResizeDelay: 400,
    theme: '',
  },
  enable() {
    if (NumericKeyboard.isEnabled)
      return;

    //DOM(document).off('focus.virtual_keyboard_c', focusEventHandler);

    DOM(document).on('focus', focusEventHandler, true);

    NumericKeyboard.isEnabled = true;
  },
  disable() {
    if (NumericKeyboard._page) {
      NumericKeyboard._page.destroyKB();
    }
    NumericKeyboard.isEnabled = false;
    DOM(document).off('focus', focusEventHandler);
  },
  onClick() {

  }

};

function focusEventHandler(event) {
  //'input[type=number], input[number]'
  /** @type {HTMLInputElement} */
  var el = event.target;
  if (el.tagName != "INPUT" || (el.getAttribute('type') != "number" && el.getAttribute('number') == null))
    return;

  /** @type {HTMLInputElement} */
  // @ts-ignore
  var elem = event.target;
  if (NumericKeyboard.isEnabled) {
    if (NumericKeyboard._page) {
      //if (!NumericKeyboard._page.isDeleting){
      NumericKeyboard._page.focusElement(elem);
      //}
    } else {
      NumericKeyboard._page = Injector.Nav.pushInto(document.body, NumericKeyboardPage, NumericKeyboard.options);
      NumericKeyboard.isOpen = true;
      NumericKeyboard._page.focusElement(elem);
      NumericKeyboard._page.onDestroy = () => {
        NumericKeyboard._page = null;
        NumericKeyboard.isOpen = false;
      };
      NumericKeyboard._page.onClick = NumericKeyboard.onClick;
    }
  }
}

function getPxNumber(val) {
  val = val + "";
  return Number(val.split('px')[0]);
}

/**
 * Detects the font scaling factor applied by Android (or other systems)
 * by creating a test element and measuring its actual rendered size
 * @returns {number} The font scale factor (1.0 = no scaling, 1.5 = 150% scaling, etc.)
 */
function detectFontScaleFactor() {
  // Create a temporary hidden element with a known font-size
  const testEl = document.createElement('span');
  testEl.style.cssText = 'position:absolute; visibility:hidden; font-size:100px; line-height:1; padding:0; margin:0; border:0;';
  testEl.textContent = 'M';
  document.body.appendChild(testEl);

  // Measure the actual rendered height
  const actualHeight = testEl.offsetHeight;
  
  // Clean up
  document.body.removeChild(testEl);

  // Calculate scale factor (expected 100px)
  const scaleFactor = actualHeight / 100;
  
  return scaleFactor;
}

class NumericKeyboardPage extends BasePage {
  constructor(options) {
    super();

    
    this.visibleParent = true;

    /** @type {HTMLInputElement} */
    this.old_input;
    /** @type {HTMLDivElement} */
    this.curr_input;

    this.mouseDownEl = null;

    this.old_input_hidden = false;

    this.blinker = null;
    this.value = null;
    this.isTextSelected = false;
    this.scrolled = 0;
    this.isPipeVisible = false;

    this._options = {
      layout: 0,
      selectOnFocus: false,
      selectForeColor: 'white',
      selectBackColor: '#039be5',
      theme: '',
    };

    this.cursorPosition = 0;

    this.inputStyle = {};

    this.setOptions(Object.assign({}, this._options, options));
  }

  /**
	 * 
	 * @param {{layout:number,selectOnFocus: boolean,selectForeColor: string,selectBackColor:string, theme:string, bodyResizeDelay: number}} value 
	 */
  setOptions(value) {
    this._options = value;
    this.className = "layout-" + this._options.layout + ' ' + this._options.theme;
  }

  unFocusCurrentElement() {
    this.stopBlinker();
    DOM(this.old_input).css({ display: this.original.elemDisplay });
    DOM(this.curr_input).remove();
    this.old_input_hidden = false;
  }

  focusElement(elem) {
    var isNew = true;
    //same element
    if (this.curr_input == elem) {
      elem.blur();
      setTimeout(() => {
        window.focus();
      }, 1);
      return;
    }
    
    //switch to new element without closing keyboard
    if (this.curr_input) {
      this.enter();
      this.unFocusCurrentElement();

      isNew = false;
    }

    /** @type {HTMLInputElement} */
    this.old_input = elem;

    /** @type {HTMLDivElement} */
    this.curr_input = document.createElement('div');
    var st = DOM(elem).css([
      'display',
      'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
      'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
      'border', 'border-top', 'border-bottom', 'border-left', 'border-right',
      'border-radius',
      'font-family', 'font-size',
      'color', 'top', 'left', 'bottom', 'right', 'width', 'height','line-height', 'text-align',
      'position', 'background', 'box-shadow']);
    
    // Detect and compensate for Android font scaling
    var fontScaleFactor = detectFontScaleFactor();
    if (fontScaleFactor > 1.0) {
      // Android is scaling up the font, so we need to scale down to compensate
      var originalFontSize = getPxNumber(st['font-size']);
      var compensatedFontSize = originalFontSize / fontScaleFactor;
      st['font-size'] = compensatedFontSize + 'px';
    }
    
    var p = getPxNumber(st['height']) - (getPxNumber(st['padding-top']) + getPxNumber(st['padding-bottom']));
    //st['line-height'] = p + 'px';
    st['overflow'] = 'hidden';
    st['align-content'] = 'center';

    this.inputStyle = st;
    DOM(this.curr_input).css(st);

    this.setValue(elem.value);

    this.cursorPosition = (this.value+"").length;

    if (this._options.selectOnFocus) {
      this.isTextSelected = true;
    }

    if (isNew) {
      this.original = {
        type: elem.type,
        bodyStyle: DOM('body').css(['height', 'overflow', 'position']),
        elemClassName: elem.className,
        elemDisplay: DOM(elem).css('display')
      };

      this.original.bodyStyle.height = "100%";
    }

    //remove focus from the old element!
    elem.blur();
    setTimeout(() => {
      window.focus();
    }, 1);


    this.startBlinker();

    if (isNew) {
      this.hookEvents();
    }

    DOM(this.curr_input).on('mousedown', (ev)=>{
      //console.log(ev.target);
      if (ev.target && ev.target.getAttribute("index") !== null){
        this.setCursorPosition(Number(ev.target.getAttribute("index")));
      } else if (ev.target == this.curr_input) {
        this.setCursorPosition((this.getValue()+"").length);
      }
    })
  }

  hookEvents() {

    /*if (isTouchDevice()) {
      var ev_name = 'touchstart';
    } else {
      var ev_name = 'click';
    }*/
    var ev_name = "mousedown"
    this.longDeleteInterval = null;
    this.longDeleteDelay = null;
    let debouncehit = DeBouncer.timeoutFirst(10, (ev)=>{
      if (ev.target.tagName != "BUTTON") {
        return;
      }
      ev.target.classList.add('active');
      setTimeout(() => {
        ev.target.classList.remove('active');
      }, 100);
      var v = ev.target.value;
      if (v == "d") {
        this.backspace();
        if (this.longDeleteInterval) clearInterval(this.longDeleteInterval);
        this.longDeleteDelay = setTimeout(()=>{
          if (this.longDeleteDelay)
            this.longDeleteInterval = setInterval(() => {
              if (this.longDeleteInterval)
                this.backspace()
            },50);
        }, 500);
      } else if (v == "e") {
        this.destroyKB();
      } else if (v == "-") {
        this.minus();
      } else {
        this.type_char(ev.target.value);
      }
    })

    this.touchesTrigger = false;

    //handle both events, in case one of them isnt avaialable
    DOM(this.page).on("touchstart", (ev) => {
      ev.stopPropagation();
      //ev.preventDefault();
      this.touchesTrigger = true;
      debouncehit(ev);
    },true);
    DOM(this.page).on("mousedown", (ev) => {
      ev.stopPropagation();
      //ev.preventDefault();
      if (this.touchesTrigger) {
        return;
      }
      debouncehit(ev)
    }, true);

    DOM(this.page).on("mouseup", (ev) => {
      ev.stopPropagation();
      //ev.preventDefault();
      this.clearLongTimeouts()
    },true)

    /*DOM(this.page).on("click", (ev) => {
      ev.stopPropagation();
      //ev.preventDefault();
    },true)*/

    var self = this;
    //handle hardware keyboard input
    DOM(document).on('keydown.virtual_keyboard', (ev) => { self.customKB_keydownhandler(ev); });
    //handle click on anything other than the keyboard
    DOM(document).on('mousedown.virtual_keyboard', (ev) => {
      this.mouseDownEl = ev.target;
    });
    DOM(document).on('click.virtual_keyboard mouseup.virtual_keyboard', (ev) => {
      /** @type {HTMLInputElement} */
      // @ts-ignore
      var el = ev.target;
      //if old element is still visible then hide the old element and exit here
      if (!this.old_input_hidden) {
        this.old_input_hidden = true;
        DOM(this.old_input).css({ display: 'none' });
        DOM(this.curr_input).css({ display: self.original.elemDisplay });
        DOM(this.curr_input).insertAfter(this.old_input);
        this.setValue(this.old_input.value);
        return;
      }
      //weird click mousedown does not match!
      if (this.mouseDownEl !== el) {
        return;
      }

      //if clicked inside current_input then return
      if (this.curr_input === el || this.curr_input.contains(el)) {
        return;
      }
      //if clicked inside keyboard then return as well
      if (self.page.contains(el)) {
        return;
      }
      //in clicked on another "input[number]" then trigger change event for the current field
      if (el.tagName === "INPUT" && (el.type === "number" || el.getAttribute('number') != null)) {
        self.curr_input.dispatchEvent(new Event('change'));
        return;
      }

      //if clicked outside of keyboard AND target element is not input number, simulate ENTER
      ev.stopPropagation();
      self.destroyKB();

    });
    
    var w_h = window.innerHeight;

    var kb_h = this.page.offsetHeight;

    //phase one: show keyboard slowly with body the same
    DOM(this.page).css({ top: (w_h - kb_h) + "px" });
    this.listenResize = true;
    this._resizeBody(true);
  }

  clearLongTimeouts(){
    clearInterval(this.longDeleteInterval)
    clearTimeout(this.longDeleteDelay)
  }

  setCursorPosition(posIndex){
    if (posIndex < 0 )
      posIndex = 0;

    this.cursorPosition = posIndex;
    this.isTextSelected = false
    clearInterval(this.blinker);
    this.startBlinker();
  }

  _resizeBody(emitResize) {
    if (!this.listenResize) {
      return;
    }
    var w_h = window.innerHeight;

    var kb_h = this.page.offsetHeight;

    //phase two resize body after keyboard is shown
    var self = this;
    setTimeout(() => {
      if (!self.page || !this.listenResize) {
        //in case page is already removed
        return;
      }
      var w_h = window.innerHeight;
      var b_h = w_h - kb_h + 10;

      DOM(self.page).css({ top: (w_h - kb_h) + "px" });

      DOM('body').css({
        height: b_h + "px",
        overflow: 'visible',
        position: 'relative'
      });
      if (emitResize) {
        window.dispatchEvent(new Event('resize'));
      }

      var c = DOM(self.curr_input).closest('.scroll').first();
      if (!c) {
        c = DOM(self.curr_input).closest('.content').first();
      }
      if (c) {
        var input_p = DOM(self.curr_input).offsetTop() + self.curr_input.offsetHeight - c.scrollTop;
        if (input_p > b_h) {
          var s = kb_h + c.scrollTop;
          DOM(c).scrollTo({ top: s, behavior: 'smooth' });
          this.scrolled = kb_h;
        }

      }

    }, this._options.bodyResizeDelay);
  }


  destroyKB() {
    this.destroy();
  }

  //prepare for removing the keyboard page
  onBeforeDestroy() {
    clearInterval(this.longDeleteInterval);
    clearTimeout(this.longDeleteDelay);
    this.unFocusCurrentElement();
    DOM(this.page).removeAllEventListeners();
    DOM(document).off('keydown.virtual_keyboard');
    DOM(document).off('click.virtual_keyboard mouseup.virtual_keyboard');
    DOM(document).off('focus.virtual_keyboard');
    DOM(document).off('mousedown.virtual_keyboard');

    var w_h = window.innerHeight;
    var kb_h = this.page.offsetHeight;
    DOM(this.page).css({ top: w_h - kb_h + "px" });

    DOM('body').css(this.original.bodyStyle);

    this.listenResize = false;
    window.dispatchEvent(new Event('resize'));

    this.enter();
  }

  onResize() {
    this.window_resize = true;
    this._resizeBody(false);
  }

  customKB_keydownhandler(e) {
    switch (e.keyCode) {
      case 37: //left
        e.preventDefault();
        this.setCursorPosition(this.cursorPosition - 1);
        break;
      case 39: //right
        e.preventDefault();
        this.setCursorPosition(this.cursorPosition + 1);
        break;  
      case 27:
        e.preventDefault();
        this.destroyKB();
        break;
      case 46: //delete
        e.preventDefault();
        this.delete();
        break;
      case 8:
        e.preventDefault();
        this.backspace();
        break;
      case 13:
        e.preventDefault();
        this.destroyKB();
        break;
      case 109:
        e.preventDefault();
        this.minus();
        break;
      case 190:
      case 110:
        e.preventDefault();
        this.type_char(".");
        break;
      case 48:
      case 96:
        e.preventDefault();
        this.type_char(0);
        break;
      case 49:
      case 97:
        e.preventDefault();
        this.type_char(1);
        break;
      case 50:
      case 98:
        e.preventDefault();
        this.type_char(2);
        break;
      case 51:
      case 99:
        e.preventDefault();
        this.type_char(3);
        break;
      case 52:
      case 100:
        e.preventDefault();
        this.type_char(4);
        break;
      case 53:
      case 101:
        e.preventDefault();
        this.type_char(5);
        break;
      case 54:
      case 102:
        e.preventDefault();
        this.type_char(6);
        break;
      case 55:
      case 103:
        e.preventDefault();
        this.type_char(7);
        break;
      case 56:
      case 104:
        e.preventDefault();
        this.type_char(8);
        break;
      case 57:
      case 105:
        e.preventDefault();
        this.type_char(9);
        break;

    }
  }

  /**
   * Sanitize the plaintext string after input to make sure it looks like a number
   * @param {string} value 
   */
  sanitizePlainTextValue(value){
    if (value==null) {
      value="";
    }
    value = String(value);

    let t_exploded = value.split('');
    if (t_exploded[0] == "0" && t_exploded.length >= 2 && t_exploded[1] != ".") {
      t_exploded.splice(1, 0, ".");
      value = t_exploded.join('');
      this.cursorPosition ++;
    }
    return value;
  }

  /**
   * 
   * @param {string} t 
   */
  setValue(t) {
    //sanitize value
    t = this.sanitizePlainTextValue(t);

    this.value = t;
    try {
      this.old_input.value = t;
    } catch(e) {
      this.old_input.value = "";
    }

    var style = "";
    if (this.isTextSelected) {
      style = `background-color: ${this._options.selectBackColor}; color: ${this._options.selectForeColor}`;
    }
    var pipechar = `<span style="border-left:1px solid ${this.inputStyle['color']};">&nbsp;</span>`;
    
    var items = (t+"").split('');
  
    var digits = Objects.map(items, (d,i) => {
      var cstyle = "";
      if (i == this.cursorPosition) {
        if (this.isPipeVisible) {
          cstyle = `<span style="position:absolute;width:1px;height:1.25rem;background-color: ${this.inputStyle['color']};top:0;left:0;"></span>`
        } else {
          cstyle = ``
        }
      } else {
        //cstyle = `border-left: 1px solid transparent;`
      } 

      return `<span index="${i}" style="position:relative;">${d}${cstyle}</span>`
    });

    this.curr_input.innerHTML = `<span style="white-space: nowrap; ${style};">` + digits.join('') + '</span>' //+ (this.isPipeVisible ? pipechar : '&nbsp;');
    
    //end pipechar
    if (this.cursorPosition >= digits.length && this.isPipeVisible) {
      this.cursorPosition = digits.length;
      this.curr_input.innerHTML += pipechar;
    }

    /*if (this.isPipeVisible) {
      DOM(this.curr_input).find(`[index=${this.cursorPosition}]`)
    }*/
  }

  getValue() {
    return this.old_input.value || this.value;
    //return this.value;
  }

  blink() {
    this.isPipeVisible = !this.isPipeVisible;
    this.setValue(this.value);
  }

  startBlinker() {
    var blink = () => {
      if (!this.isDeleted) {
        this.blink();
      }
    }
    this.blinker = setInterval(blink, 400);
    blink();
  }

  stopBlinker() {
    this.isTextSelected = false;
    clearInterval(this.blinker);
    this.setValue(this.getValue().replace(/(,|\.)*$/,''));
  }
  type_char(chr) {
    var r_val = this.getValue();

    if (this.isTextSelected) {
      this.isTextSelected = false;
      r_val = "";
    }

    //if DOT already exists, do nothing
    if (chr == "." && r_val.indexOf(".") >= 0) {
      return;
    }

    var digits = (r_val+"").split('');
    digits.splice(this.cursorPosition,0,chr.toString())
    this.cursorPosition ++;
    this.setValue( digits.join(''));
    this.old_input.dispatchEvent(new Event('input'));
    this.onClick();
    return false;
  }
  backspace() {
    if (this.cursorPosition > 0 ) {
      var r_val = this.getValue(); //remove caret
      this.isTextSelected = false;

      var digits = (r_val+"").split('');
      digits.splice(this.cursorPosition-1,1)
      this.cursorPosition --;

      this.setValue(digits.join('')); //remove last char and add caret
      if (this.cursorPosition<=0) {
        this.clearLongTimeouts();
      }
      this.old_input.dispatchEvent(new Event('input'));
    }

    this.onClick();
    return false;
  }
  delete() {
    var r_val = this.getValue()+""; //remove caret
    var digits = r_val.split('');
    
    if (this.cursorPosition < digits.length ) {
      this.isTextSelected = false;


      digits.splice(this.cursorPosition,1)
      this.cursorPosition;

      this.setValue(digits.join('')); //remove last char and add caret
      this.old_input.dispatchEvent(new Event('input'));
    }

    this.onClick();
    return false;
  }
  /**
	 * *** Override ***
	 */
  onClick() {

  }
  minus() {
    var r_val = this.getValue(); //remove caret
    this.isTextSelected = false;

    if (r_val.substring(0, 1) == "-") {
      //Remove minus
      this.setCursorPosition(this.cursorPosition - 1);
      this.setValue(r_val.substring(1, r_val.length)); //remove minus char
    }
    else {
      //remove minus
      this.setCursorPosition(this.cursorPosition + 1);
      this.setValue("-" + r_val); //add minus
    }
    this.old_input.dispatchEvent(new Event('input'));
    this.onClick();
    return false;
  }

  enter(silent) {
    this.stopBlinker();
    silent = silent || false;
    if (this.curr_input != null && typeof (this.getValue()) !== "undefined") {
      //trigger onchange
      this.old_input.dispatchEvent(new Event('change'));

      //trigger blur
      this.old_input.dispatchEvent(new Event('blur'));
    }
    if (!silent)
      this.onClick();
    return false;
  }

  get template() {
    return this.extendTemplate(super.template, template);
  }
}

NumericKeyboardPage.selector = "page-NumericKeyboardPage";
NumericKeyboardPage.className = "page-NumericKeyboardPage";