export const UI = {
  orbEl: document.getElementById("orb"),
  badgeEl: document.getElementById("badge"),
  badgeTx: document.getElementById("badge-text"),
  logEl: document.getElementById("log"),
  btnEl: document.getElementById("btn"),

  setStatus(state, text) {
    this.badgeEl.className = "badge " + state;
    this.badgeTx.textContent = text;
    this.orbEl.className = "orb " + state;
  },

  log(msg) {
    this.logEl.textContent += "\n" + msg;
    this.logEl.scrollTop = this.logEl.scrollHeight;
  },

  setButton(text, className, disabled = false) {
    this.btnEl.textContent = text;
    this.btnEl.className = "btn " + className;
    this.btnEl.disabled = disabled;
  }
};
