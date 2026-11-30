function setupWorksheetAnswerKey(box, question) {
  const label = document.createElement('label');
  label.textContent = 'เฉลย (ไม่บังคับ; ข้อเลือกหลายคำตอบคั่นด้วย |)';
  const field = document.createElement('input');
  field.className = 'qb-key';
  field.value = (question.correctOptions || []).join(' | ');
  label.append(field);
  const type = box.querySelector('.qb-type');
  type.closest('label').after(label);
  const refresh = () => label.classList.toggle('hidden', !['radio','checkbox','drag'].includes(type.value));
  type.addEventListener('change', refresh);
  refresh();
}

function worksheetAutoResult(question, value) {
  const key = question.correctOptions;
  if (!['radio','checkbox','drag'].includes(question.type) || !key?.length) return '';
  const picked = Array.isArray(value) ? [...new Set(value)] : value ? [value] : [];
  if (!picked.length) return 'ไม่ได้ตอบ';
  return picked.length === key.length && key.every(opt => picked.includes(opt)) ? 'ถูก' : 'ผิด';
}

function renderWorksheetQuestionReview(question, value, submission) {
  if (!['teacher','admin'].includes(state.user?.Role) || !submission.SubmissionID) return '';
  const automatic = worksheetAutoResult(question, value);
  if (automatic) return `<p>ผลตรวจอัตโนมัติ: <b>${automatic}</b></p>`;
  const answer = JSON.stringify(value ?? null);
  let saved = {};
  try {
    const previous = JSON.parse(submission.WorksheetReview || '{}')[question.id];
    if (previous?.answer === answer) saved = previous;
  } catch (_) {}
  return `<div class="worksheet-manual-review" data-id="${escapeHtml(submission.SubmissionID)}" data-question="${escapeHtml(question.id)}" data-answer="${escapeHtml(answer)}">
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
  button.disabled = true;
  result.textContent = 'กำลังบันทึก…';
  try {
    await apiPost({action:'updateSubmission', submissionId:root.dataset.id, userId:state.user.UserID, worksheetReview});
    result.textContent = 'บันทึกแล้ว';
    const row = state.submissions.find(item => String(item.SubmissionID) === root.dataset.id);
    if (row) {
      let reviews;
      try { reviews = JSON.parse(row.WorksheetReview || '{}'); } catch (_) { reviews = {}; }
      row.WorksheetReview = JSON.stringify({...reviews, [worksheetReview.questionId]:worksheetReview});
    }
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}
