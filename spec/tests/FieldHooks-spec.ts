// @ts-nocheck
import './../../index';

import { NavController } from "../../core/NavController";
import { DOM } from '../../core/DOM';
import { BasePage } from '../../pages/BasePage';

class FieldHooksPage extends BasePage {
  text = "start";
  log: string[] = [];
  valueOnChange: string = null;

  onFieldFocus(ev) { this.log.push('focus:' + ev.target.name); }
  onFieldBlur(ev) { this.log.push('blur:' + ev.target.name); }
  onFieldInput(ev) { this.log.push('input:' + ev.target.name); }
  onFieldChange(ev) {
    this.log.push('change:' + ev.target.name);
    this.valueOnChange = this.text;
  }

  get template() {
    return this.extendTemplate(super.template, `<input type="text" name="txt" bind="this.text" />`);
  }
}

class LegacyInitPage extends FieldHooksPage {
  legacyCalls = 0;

  _init() {
    super._init({
      change: () => { this.legacyCalls++; },
    });
  }
}

var Nav = new NavController();

function getInput(page): HTMLInputElement {
  return DOM(page.page).find('input[name="txt"]')[0];
}

describe('onField* hooks', function () {
  let page;

  afterEach(function () {
    page.destroy();
  });

  it('fire for bound form elements', function () {
    page = Nav.push(FieldHooksPage);
    const input = getInput(page);

    input.dispatchEvent(new Event('focus'));
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('blur'));

    expect(page.log).toEqual(['focus:txt', 'input:txt', 'change:txt', 'blur:txt']);
  });

  it('onFieldChange sees the updated model value', function () {
    page = Nav.push(FieldHooksPage);
    const input = getInput(page);

    input.value = "edited";
    input.dispatchEvent(new Event('change'));

    expect(page.text).toBe("edited");
    expect(page.valueOnChange).toBe("edited");
  });

  it('legacy _init callback map still works and takes precedence', function () {
    page = Nav.push(LegacyInitPage);
    const input = getInput(page);

    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('focus'));

    expect(page.legacyCalls).toBe(1);
    expect(page.log).toEqual(['focus:txt']);
  });
});
