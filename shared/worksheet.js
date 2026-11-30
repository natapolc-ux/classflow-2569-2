function mapWorksheetQuestions(questions, render) {
  let main = 0, sub = 0, grouped = false;
  return questions.map(q => {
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

function renderWorksheetDrag(q, value, enabled) {
  const disabled = enabled ? '' : 'disabled';
  return `<div class="worksheet-drag" ondragover="if (worksheetDragged?.closest('.worksheet-drag') === this) event.preventDefault()" ondrop="event.preventDefault(); chooseWorksheetAnswer(worksheetDragged, this); worksheetDragged = null">
    <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-block:.5rem">${(q.options || []).map(opt => `<button type="button" style="max-width:100%;white-space:normal;overflow-wrap:anywhere" value="${escapeHtml(opt)}" draggable="${enabled}" ${disabled} ondragstart="worksheetDragged = this; event.dataTransfer.setData('text/plain', this.value); event.dataTransfer.effectAllowed = 'copy'" ondragend="worksheetDragged = null" onclick="chooseWorksheetAnswer(this, this.closest('.worksheet-drag'))">${escapeHtml(opt)}</button>`).join('')}</div>
    <div style="border:1px dashed currentColor;padding:.5rem"><select style="width:100%;min-width:0" aria-label="คำตอบ: ${escapeHtml(q.label)}" data-question-id="${escapeHtml(q.id)}" ${disabled}>
      <option value="">ลากคำตอบมาวาง หรือเลือกคำตอบ</option>
      ${(q.options || []).map(opt => `<option value="${escapeHtml(opt)}" ${value === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}
    </select></div>
  </div>`;
}

function setupWorksheetQuestionBuilder(box, q) {
  const type = box.querySelector('.qb-type');
  type.add(new Option('หัวข้อใหญ่ (ไม่ต้องตอบ)', 'section'));
  type.add(new Option('ลากคำตอบลงช่อง', 'drag'));
  if (q.type === 'section' || q.type === 'drag') type.value = q.type;
  const update = () => {
    box.querySelector('.qb-options-wrap').classList.toggle('hidden', !['radio','checkbox','drag'].includes(type.value));
    box.querySelector('.qb-required').closest('label').classList.toggle('hidden', type.value === 'section');
    box.querySelector('.qb-worksheet-url')?.classList.toggle('hidden', type.value === 'section');
  };
  type.onchange = update;
  update();
}
