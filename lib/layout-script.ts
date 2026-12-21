/**
 * Runs inline in <head> before paint: applies the saved sidebar and NEXA panel state as
 * data attributes on <html>, which the `collapsed:` and `nexa-open:` CSS variants follow.
 */
export const LAYOUT_SCRIPT = `try{var d=document.documentElement;d.dataset.sidebar=localStorage.getItem('nexa:sidebar')||'expanded';d.dataset.nexa=localStorage.getItem('nexa:nexa')||'closed'}catch(e){}`;
