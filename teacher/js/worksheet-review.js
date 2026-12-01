function setupWorksheetAnswerKey(box, question) {
  const label = document.createElement('label');
  label.textContent = 'เฉลย (ไม่บังคับ; หลายคำตอบคั่นด้วย |; ข้อจับคู่ใส่ตามลำดับช่อง)';
  const field = document.createElement('input');
  field.className = 'qb-key';
  field.value = isWorksheetBlank(question.type) ? '' : (question.correctOptions || []).join(' | ');
  label.append(field);
  const type = box.querySelector('.qb-type');
  type.closest('label').after(label);
  const refresh = () => label.classList.toggle('hidden', !['radio','checkbox','drag','drag-match','drag-many'].includes(type.value));
  type.addEventListener('change', refresh);
  refresh();
}

function worksheetAutoResult(question, value) {
  const key = question.correctOptions;
  if (!['radio','checkbox','drag','drag-many'].includes(question.type) || !key?.length) return '';
  const picked = Array.isArray(value) ? [...new Set(value)] : value ? [value] : [];
  if (!picked.length) return 'ไม่ได้ตอบ';
  return picked.length === key.length && key.every(opt => picked.includes(opt)) ? 'ถูก' : 'ผิด';
}

function renderWorksheetQuestionReview(question, value, submission) {
  if (!['teacher','admin'].includes(state.user?.Role) || !submission.SubmissionID) return '';
  if (isWorksheetBlank(question.type)) {
    const normalize = (value, slot) => {
      const text = String(value ?? '').normalize('NFC').trim();
      return question.ignoreCase && question.blankModes?.[slot] !== 'select' ? text.toLowerCase() : text;
    };
    return '<ul>' + question.label.split(/_{3,}/).slice(1).map((_, slot) => {
      const answer = Array.isArray(value) ? value[slot] || '' : '';
      const accepted = question.correctOptions?.[slot] || [];
      const result = !normalize(answer, slot) ? 'ไม่ได้ตอบ' : accepted.some(key => normalize(key, slot) === normalize(answer, slot)) ? 'ถูก' : 'ผิด';
      return `<li>ช่อง ${slot + 1}: ${escapeHtml(answer || 'ไม่ได้ตอบ')}${accepted.length ? ` — <b>${result}</b>` : renderWorksheetManualReview(question, answer, submission, slot)}</li>`;
    }).join('') + '</ul>';
  }
  const matching = question.type === 'drag-match';
  const slots = matching ? (question.slots || []).map((label, index) => {
    const answer = Array.isArray(value) ? value[index] : '';
    const key = question.correctOptions?.[index];
    const result = key ? (!answer ? 'ไม่ได้ตอบ' : answer === key ? 'ถูก' : 'ผิด') : '';
    return `<li>${escapeHtml(label)}: ${escapeHtml(answer || 'ไม่ได้ตอบ')}${result ? ` — <b>${result}</b>` : ''}</li>`;
  }).join('') : '';
  const details = slots ? `<ul>${slots}</ul>` : '';
  if (matching && question.correctOptions?.length) return details;
  const automatic = worksheetAutoResult(question, value);
  if (automatic) return `<p>ผลตรวจอัตโนมัติ: <b>${automatic}</b></p>`;
  return details + renderWorksheetManualReview(question, value, submission);
}

function renderWorksheetManualReview(question, value, submission, slot) {
  const answer = JSON.stringify(value ?? null);
  const reviewKey = slot === undefined ? question.id : JSON.stringify([question.id, slot]);
  let saved = {};
  try {
    const previous = JSON.parse(submission.WorksheetReview || '{}')[reviewKey];
    if (previous?.answer === answer) saved = previous;
  } catch (_) {}
  return `<div class="worksheet-manual-review" data-id="${escapeHtml(submission.SubmissionID)}" data-question="${escapeHtml(question.id)}" data-slot="${slot ?? ''}" data-answer="${escapeHtml(answer)}">
    <label>ผลตรวจ <select>${['','ผ่าน','ให้แก้ไข'].map(status => `<option value="${status}" ${(saved.status || '') === status ? 'selected' : ''}>${status || 'ยังไม่ตรวจ'}</option>`).join('')}</select></label>
    <label>ข้อเสนอแนะ <input maxlength="1000" value="${escapeHtml(saved.note || '')}"></label>
    <button type="button" onclick="saveWorksheetQuestionReview(this)">บันทึกผลตรวจข้อนี้</button>
    <span role="status"></span>
  </div>`;
}

async function saveWorksheetQuestionReview(button) {
  const root = button.closest('.worksheet-manual-review');
  const result = root.querySelector('[role=status]');
  const worksheetReview = {questionId: root.dataset.question, answer: root.dataset.answer, status: root.querySelector('select').value, note: root.querySelector('input').value};
  if (root.dataset.slot !== '') worksheetReview.slot = Number(root.dataset.slot);
  button.disabled = true;
  result.textContent = 'กำลังบันทึก…';
  try {
    await apiPost({action:'updateSubmission', submissionId:root.dataset.id, userId:state.user.UserID, worksheetReview});
    result.textContent = 'บันทึกแล้ว';
    const row = state.submissions.find(item => String(item.SubmissionID) === root.dataset.id);
    if (row) {
      let reviews;
      try { reviews = JSON.parse(row.WorksheetReview || '{}'); } catch (_) { reviews = {}; }
      const key = worksheetReview.slot === undefined ? worksheetReview.questionId : JSON.stringify([worksheetReview.questionId, worksheetReview.slot]);
      row.WorksheetReview = JSON.stringify({...reviews, [key]:worksheetReview});
    }
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}
