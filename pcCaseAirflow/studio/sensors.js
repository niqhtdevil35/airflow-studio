// HWiNFO and other delimited logs. Keep columns by index: names can repeat.
function split(line, separator) {
  const values = [];
  let token = '',
    quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        token += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && ch === separator) {
      values.push(token.trim());
      token = '';
    } else token += ch;
  }
  values.push(token.trim());
  return values;
}
export function sensors(text) {
  const lines = text.trim().split(/\r?\n/),
    header = lines.shift();
  const sep = [';', ',', '\t'].sort((a, b) => split(header, b).length - split(header, a).length)[0];
  const labels = split(header, sep);
  if (labels.length < 2 || !lines.length) throw Error('Başlık ve en az bir satır sensör ölçümü gerekli.');
  const cols = labels.map((label, i) => ({ label, i, min: Infinity, max: -Infinity, count: 0, mean: 0 }));
  for (const line of lines) {
    const parts = split(line, sep);
    if (parts.length !== cols.length) continue;
    parts.forEach((raw, j) => {
      const value = Number(raw.replace(',', '.'));
      if (!raw || !Number.isFinite(value)) return;
      const c = cols[j];
      c.min = Math.min(c.min, value);
      c.max = Math.max(c.max, value);
      c.mean += (value - c.mean) / ++c.count;
    });
  }
  const valid = cols.filter((c) => c.count > 0);
  if (!valid.length) throw Error('Sayısal ölçüm sütunu bulunamadı.');
  return valid;
}
