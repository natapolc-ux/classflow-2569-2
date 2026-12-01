function mapWorksheetQuestions(questions, render) {
  let main = 0, sub = 0, grouped = false;
  return questions.map(q => {
    if (isWorksheetLayout(q.type)) return render(q, '');
    if (q.type === 'section') {
      grouped = true;
      sub = 0;
      return render(q, String(++main));
    }
    return render(q, grouped ? main + '.' + (++sub) : String(++main));
  }).join('');
}

let worksheetDragged = null;
function chooseWorksheetAnswer(button, box) {
  if (!button || button.disabled || button.closest('.worksheet-drag') !== box) return;
  const select = box.querySelector('select');
  if (!select.disabled) select.value = button.value;
}

function worksheetDrop(event, target) {
  event.preventDefault();
  const button = worksheetDragged;
  worksheetDragged = null;
  const box = target.closest('.worksheet-drag');
  if (!button || button.disabled || button.closest('.worksheet-drag') !== box) return;
  const select = target.querySelector('select');
  if (select && !select.disabled) select.value = button.value;
  const option = [...target.querySelectorAll('input[type=checkbox]')].find(input => input.value === button.value);
  if (option && !option.disabled) option.checked = true;
}

function renderWorksheetAdvancedDrag(q, value, enabled) {
  const disabled = enabled ? '' : 'disabled';
  const chosen = Array.isArray(value) ? value : [];
  const opts = q.options || [];
  const field = `data-question-id="${escapeHtml(q.id)}" ${disabled}`;
  const drop = 'style="border:1px dashed currentColor;padding:.5rem;margin:.4rem 0" ondragover="if (worksheetDragged?.closest(\'.worksheet-drag\') === this.closest(\'.worksheet-drag\')) event.preventDefault()" ondrop="worksheetDrop(event, this)"';
  const matching = q.type === 'drag-match';
  const bank = opts.map(opt => `<button type="button" value="${escapeHtml(opt)}" draggable="${enabled}" ${disabled} ondragstart="worksheetDragged = this; event.dataTransfer.setData('text/plain', this.value); event.dataTransfer.effectAllowed = 'copy'" ondragend="worksheetDragged = null" ${matching ? '' : 'onclick="const field = [...this.closest(\'.worksheet-drag\').querySelectorAll(\'input[type=checkbox]\')].find(x => x.value === this.value); if (field && !field.disabled) field.checked = true"'}>${escapeHtml(opt)}</button>`).join(' ');
  const slots = matching ? (q.slots || []).map((label, index) => `<div ${drop}><label>${escapeHtml(label)} <select ${field}><option value="">ลากมาวางหรือเลือก</option>${opts.map(opt => `<option value="${escapeHtml(opt)}" ${chosen[index] === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}</select></label></div>`).join('') :
    `<fieldset ${drop}><legend>ลากมาวางในช่องนี้ หรือแตะเพื่อเลือก/ยกเลิก</legend>${opts.map(opt => `<label><input type="checkbox" ${field} value="${escapeHtml(opt)}" ${chosen.includes(opt) ? 'checked' : ''}> ${escapeHtml(opt)}</label>`).join(' ')}</fieldset>`;
  return `<div class="worksheet-drag">${bank}${slots}</div>`;
}

function renderWorksheetDrag(q, value, enabled) {
  if (q.type !== 'drag') return renderWorksheetAdvancedDrag(q, value, enabled);
  const disabled = enabled ? '' : 'disabled';
  return `<div class="worksheet-drag" ondragover="if (worksheetDragged?.closest('.worksheet-drag') === this) event.preventDefault()" ondrop="event.preventDefault(); chooseWorksheetAnswer(worksheetDragged, this); worksheetDragged = null">
    <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-block:.5rem">${(q.options || []).map(opt => `<button type="button" style="max-width:100%;white-space:normal;overflow-wrap:anywhere" value="${escapeHtml(opt)}" draggable="${enabled}" ${disabled} ondragstart="worksheetDragged = this; event.dataTransfer.setData('text/plain', this.value); event.dataTransfer.effectAllowed = 'copy'" ondragend="worksheetDragged = null" onclick="chooseWorksheetAnswer(this, this.closest('.worksheet-drag'))">${escapeHtml(opt)}</button>`).join('')}</div>
    <div style="border:1px dashed currentColor;padding:.5rem"><select style="width:100%;min-width:0" aria-label="คำตอบ: ${escapeHtml(q.label)}" data-question-id="${escapeHtml(q.id)}" ${disabled}>
      <option value="">ลากคำตอบมาวาง หรือเลือกคำตอบ</option>
      ${(q.options || []).map(opt => `<option value="${escapeHtml(opt)}" ${value === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}
    </select></div>
  </div>`;
}

function isWorksheetLayout(type) {
  return type === 'layout-text' || type === 'layout-image';
}

function renderWorksheetLayout(q) {
  const align = ['left','center','right'].includes(q.align) ? q.align : 'left';
  const style = `margin:.5rem 0;text-align:${align};overflow-wrap:anywhere`;
  if (q.type === 'layout-image') {
    const src = String(q.imageUrl || '').trim();
    if (!/^https:\/\/[^\s]+$/i.test(src)) return '<p>กรุณาระบุลิงก์รูป HTTPS</p>';
    const width = [25,50,75,100].includes(q.imageWidth) ? q.imageWidth : 75;
    return `<figure style="${style}"><img src="${escapeHtml(src)}" alt="${escapeHtml(q.label)}" referrerpolicy="no-referrer" loading="lazy" style="width:${width}%;max-width:100%;height:auto"></figure>`;
  }
  const tag = q.textStyle === 'heading' ? 'h3' : 'div';
  const text = escapeHtml(q.label);
  const format = (q.bold ? '<strong>' : '') + (q.italic ? '<em>' : '') + text +
    (q.italic ? '</em>' : '') + (q.bold ? '</strong>' : '');
  return `<${tag} style="${style};white-space:pre-wrap">${format}</${tag}>`;
}

let draggedWorksheetRow = null;

function setupWorksheetLayoutEditor(box, q) {
  const type = box.querySelector('.qb-type');
  const label = box.querySelector('.qb-label');
  // A textarea preserves line breaks for written blocks and mixed inline questions.
  const text = document.createElement('textarea');
  text.className = label.className;
  text.placeholder = label.placeholder;
  text.value = q.label || '';
  text.rows = 2;
  label.replaceWith(text);
  const controls = document.createElement('div');
  controls.innerHTML = '<label>จัดวาง <select class="qb-layout-align"><option value="left">ชิดซ้าย</option><option value="center">กึ่งกลาง</option><option value="right">ชิดขวา</option></select></label><div class="qb-layout-text"><label>รูปแบบ <select class="qb-layout-style"><option value="normal">ข้อความ</option><option value="heading">หัวข้อ</option></select></label><label><input type="checkbox" class="qb-layout-bold"> ตัวหนา</label><label><input type="checkbox" class="qb-layout-italic"> ตัวเอียง</label></div><div class="qb-layout-image"><label>ลิงก์รูปโดยตรง (HTTPS) <input type="url" class="qb-layout-url"></label><label>ความกว้าง <select class="qb-layout-width"><option>25</option><option>50</option><option>75</option><option>100</option></select>%</label></div>';
  box.querySelector('.qb-options-wrap').after(controls);
  controls.querySelector('.qb-layout-align').value = q.align || 'left';
  controls.querySelector('.qb-layout-style').value = q.textStyle || 'normal';
  controls.querySelector('.qb-layout-bold').checked = q.bold === true;
  controls.querySelector('.qb-layout-italic').checked = q.italic === true;
  controls.querySelector('.qb-layout-url').value = q.imageUrl || '';
  controls.querySelector('.qb-layout-width').value = q.imageWidth || 75;
  const refresh = () => {
    controls.classList.toggle('hidden', !isWorksheetLayout(type.value));
    controls.querySelector('.qb-layout-text').classList.toggle('hidden', type.value !== 'layout-text');
    controls.querySelector('.qb-layout-image').classList.toggle('hidden', type.value !== 'layout-image');
    text.placeholder = type.value === 'layout-image' ? 'คำอธิบายรูปสำหรับผู้เรียน' : 'พิมพ์ข้อความหรือโจทย์ (ขึ้นบรรทัดได้)';
  };
  type.addEventListener('change', refresh);
  refresh();

  const order = document.createElement('div');
  const handle = document.createElement('span');
  handle.textContent = '⠿ ลากเพื่อย้าย';
  handle.draggable = true;
  handle.style.cursor = 'grab';
  handle.ondragstart = event => {
    draggedWorksheetRow = box;
    event.dataTransfer.setData('text/plain', 'worksheet-row');
    event.dataTransfer.effectAllowed = 'move';
  };
  handle.ondragend = () => { draggedWorksheetRow = null; };
  box.ondragover = event => {
    if (draggedWorksheetRow && draggedWorksheetRow !== box && draggedWorksheetRow.parentElement === box.parentElement) event.preventDefault();
  };
  box.ondrop = event => {
    const row = draggedWorksheetRow;
    if (!row || row === box || row.parentElement !== box.parentElement) return;
    event.preventDefault();
    const bounds = box.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) box.before(row);
    else box.after(row);
    draggedWorksheetRow = null;
  };
  order.append(handle);
  for (const [labelText, delta] of [['↑ ขึ้น', -1], ['↓ ลง', 1]]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = labelText;
    button.onclick = () => {
      const other = delta < 0 ? box.previousElementSibling : box.nextElementSibling;
      if (other) delta < 0 ? other.before(box) : other.after(box);
      button.focus();
    };
    order.append(button);
  }
  box.append(order);
}

function readWorksheetLayoutEditor(box, q) {
  if (!isWorksheetLayout(q.type)) return;
  q.align = box.querySelector('.qb-layout-align').value;
  if (q.type === 'layout-image') {
    q.imageUrl = box.querySelector('.qb-layout-url').value.trim();
    q.imageWidth = Number(box.querySelector('.qb-layout-width').value);
  } else {
    q.textStyle = box.querySelector('.qb-layout-style').value;
    q.bold = box.querySelector('.qb-layout-bold').checked;
    q.italic = box.querySelector('.qb-layout-italic').checked;
  }
  q.required = false;
}

function isWorksheetBlank(type) {
  return ['blank-text','blank-select','blank-mixed'].includes(type);
}

function renderWorksheetBlanks(q, saved, active) {
  return `<span style="white-space:pre-wrap;overflow-wrap:anywhere">${q.label.split(/_{3,}/).map((part, i) => {
    if (!i) return escapeHtml(part);
    const value = Array.isArray(saved) ? saved[i - 1] || '' : '';
    const attr = `aria-label="ช่องว่างที่ ${i}" data-question-id="${escapeHtml(q.id)}" style="display:inline-block;width:10em;max-width:100%;margin:.15em" ${active ? '' : 'disabled'}`;
    const input = q.type === 'blank-text' || (q.type === 'blank-mixed' && q.blankModes?.[i - 1] !== 'select')
      ? `<input type="text" maxlength="500" ${attr} value="${escapeHtml(value)}">`
      : `<select ${attr}><option value="">เลือกคำตอบ</option>${(q.blankOptions?.[i - 1] || []).map(opt => `<option value="${escapeHtml(opt)}" ${value === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}</select>`;
    return input + escapeHtml(part);
  }).join('')}</span>`;
}

function setupBlankEditor(box, q) {
  const type = box.querySelector('.qb-type');
  const sentence = box.querySelector('.qb-label');
  const editor = document.createElement('div');
  editor.innerHTML = '<p>ใช้ ___ แทนช่องว่างในโจทย์ และคั่นตัวเลือกหรือเฉลยหลายแบบด้วย |</p><label><input type="checkbox" class="qb-ignore-case"> ไม่แยกตัวพิมพ์ใหญ่–เล็ก</label><div class="qb-blank-rows"></div>';
  box.querySelector('.qb-options-wrap').after(editor);
  const ignore = editor.querySelector('.qb-ignore-case');
  ignore.checked = q.ignoreCase === true;
  const rows = editor.querySelector('.qb-blank-rows');
  const update = () => {
    editor.classList.toggle('hidden', !isWorksheetBlank(type.value));
    if (!isWorksheetBlank(type.value)) return;
    ignore.parentElement.classList.toggle('hidden', type.value === 'blank-select');
    const count = Math.min(30, sentence.value.split(/_{3,}/).length - 1);
    for (let i = rows.children.length; i < count; i++) {
      const row = document.createElement('div');
      row.innerHTML = `<strong>ช่อง ${i + 1}</strong><label>ตัวเลือก<input class="qb-blank-options"></label><label>เฉลย (ไม่บังคับ)<input class="qb-blank-key"></label>`;
      const mode = document.createElement('label');
      mode.innerHTML = '<span>วิธีตอบ </span><select class="qb-blank-mode"><option value="text">พิมพ์เอง</option><option value="select">ดร็อปดาวน์</option></select>';
      row.prepend(mode);
      mode.querySelector('select').value = q.blankModes?.[i] || 'text';
      mode.querySelector('select').addEventListener('change', update);
      row.querySelector('.qb-blank-options').value = (q.blankOptions?.[i] || []).join(' | ');
      row.querySelector('.qb-blank-key').value = (isWorksheetBlank(q.type) ? q.correctOptions?.[i] || [] : []).join(' | ');
      rows.append(row);
    }
    [...rows.children].forEach((row, i) => {
      row.hidden = i >= count;
      const mode = row.querySelector('.qb-blank-mode');
      mode.parentElement.classList.toggle('hidden', type.value !== 'blank-mixed');
      const select = type.value === 'blank-select' || (type.value === 'blank-mixed' && mode.value === 'select');
      row.querySelector('.qb-blank-options').parentElement.classList.toggle('hidden', !select);
    });
  };
  sentence.addEventListener('input', update);
  type.addEventListener('change', update);
  update();
}

function readBlankEditor(box, q) {
  if (!isWorksheetBlank(q.type)) return;
  const count = q.label.split(/_{3,}/).length - 1;
  const gather = selector => [...box.querySelectorAll(selector)].slice(0, count).map(x => x.value.split('|').map(v => v.trim()).filter(Boolean));
  q.correctOptions = gather('.qb-blank-key');
  if (q.type !== 'blank-text') q.blankOptions = gather('.qb-blank-options');
  if (q.type === 'blank-mixed') q.blankModes = [...box.querySelectorAll('.qb-blank-mode')].slice(0, count).map(x => x.value);
  q.ignoreCase = q.type !== 'blank-select' && box.querySelector('.qb-ignore-case').checked;
}

function setupWorksheetQuestionBuilder(box, q) {
  const type = box.querySelector('.qb-type');
  type.add(new Option('หัวข้อใหญ่ (ไม่ต้องตอบ)', 'section'));
  type.add(new Option('ลากคำตอบลงช่อง', 'drag'));
  type.add(new Option('ลากจับคู่หลายช่อง', 'drag-match'));
  type.add(new Option('ลากหลายคำตอบลงช่องเดียว', 'drag-many'));
  type.add(new Option('เติมคำในประโยค – พิมพ์เอง', 'blank-text'));
  type.add(new Option('เติมคำในประโยค – ดร็อปดาวน์', 'blank-select'));
  type.add(new Option('จัดหน้า – บรรทัดข้อความ', 'layout-text'));
  type.add(new Option('จัดหน้า – รูปภาพ', 'layout-image'));
  type.add(new Option('จัดหน้า – ประโยคแทรกช่องตอบหลายชนิด', 'blank-mixed'));
  if (['section','drag','drag-match','drag-many'].includes(q.type) || isWorksheetBlank(q.type) || isWorksheetLayout(q.type)) type.value = q.type;
  setupWorksheetLayoutEditor(box, q);
  const slotsLabel = document.createElement('label');
  slotsLabel.textContent = 'ชื่อช่องจับคู่ (คั่นด้วย | ตามลำดับ)';
  const slotsInput = document.createElement('input');
  slotsInput.className = 'qb-slots';
  slotsInput.value = (q.slots || []).join(' | ');
  slotsLabel.append(slotsInput);
  box.querySelector('.qb-options-wrap').after(slotsLabel);
  const update = () => {
    box.querySelector('.qb-options-wrap').classList.toggle('hidden', !['radio','checkbox','drag','drag-match','drag-many'].includes(type.value));
    slotsLabel.classList.toggle('hidden', type.value !== 'drag-match');
    const decorative = type.value === 'section' || isWorksheetLayout(type.value);
    box.querySelector('.qb-required').closest('label').classList.toggle('hidden', decorative);
    box.querySelector('.qb-worksheet-url')?.classList.toggle('hidden', decorative);
  };
  type.onchange = update;
  update();
  setupBlankEditor(box, q);
}
