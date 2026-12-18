import { e } from './model.js'

export function field(k, label, v = '', type = 'text', min = 3, max = 140, extra = '') {
  let opts = Array.isArray(type), area = type === 'area', attr = ' name="' + k + '" required ' + extra
  return `<label class="${area || type === 'file' ? 'full' : ''}">${label}${opts ? '<select' + attr +
    '><option value="">Seleccionar…</option>' + type.map((x, i) => '<option value="' + e(k === 'target' ? i : x) +
    '" ' + (String(v) === String(k === 'target' ? i : x) ? 'selected' : '') + '>' + e(x) + '</option>').join('') +
    '</select>' : area ? '<textarea' + attr + ' minlength="' + min + '" maxlength="' + max + '">' + e(v) +
    '</textarea>' : '<input type="' + type + '"' + attr + (type === 'text' ? ' minlength="' + min + '" maxlength="' +
    max + '"' : type === 'number' ? ' inputmode="numeric" step="1" min="' + min + '" max="' + max + '"' : '') +
    ' value="' + e(v) + '">'} </label>`
}

export const area = (k, l, v, m = 400) => field(k, l, v, 'area', 8, m)
export const check = l => '<label class="full"><input type="checkbox" required> ' + l + '</label>'

export function selectTask(label, key, entries, val) {
  return '<label>' + label + '<select name="' + key + '">' + entries.map(([id, title]) => '<option value="' + e(id) + '" ' + (id === val ? 'selected' : '') + '>' + e(title) + '</option>').join('') + '</select></label>'
}
