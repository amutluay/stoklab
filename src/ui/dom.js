export const el = id => document.getElementById(id);
export const setText = (id, value) => { el(id).textContent = value; };
export const enable = (id, on = true) => { el(id).disabled = !on; };
export const pill = value => setText('status', value);
