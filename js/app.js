// ===== TRẠNG THÁI ỨNG DỤNG =====
let subjects = [];
let currentSubject = null;
let questions = [];
let currentIndex = 0;
let userAnswers = []; // Lưu index đáp án đã chốt
let stagedAnswers = []; // Lưu index đáp án đang chọn tạm (chờ nhấn Enter xác nhận ở chế độ ôn luyện)
let flaggedQuestions = new Set();
let quizMode = 'chill'; // 'chill' | 'exam' | 'handbook'
let isReviewMode = false;

// Trạng thái Sổ tay & Chạy mô tả thuật toán
let handbookTopics = [];
let currentTopicIndex = 0;
let simStepIndex = 0;
let simPlayInterval = null;

// Đồng hồ bấm giờ
let timerInterval = null;
let timerSeconds = 0;
let isTimerRunning = false;

// ===== DOM ELEMENTS =====
const views = {
  home: document.getElementById('view-home'),
  subject: document.getElementById('view-subject'),
  handbook: document.getElementById('view-handbook'),
  quiz: document.getElementById('view-quiz'),
  result: document.getElementById('view-result')
};

const searchInput = document.getElementById('search-input');
const btnTheme = document.getElementById('btn-theme');
const subjectGrid = document.getElementById('subject-grid');
const chapterList = document.getElementById('chapter-list');

// ===== KHỞI TẠO =====
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadSubjects();
  bindEvents();
});

function initTheme() {
  const saved = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  btnTheme.textContent = saved === 'dark' ? '☀️' : '🌙';
}

async function loadSubjects() {
  try {
    const res = await fetch('data/subjects.json');
    subjects = await res.json();
    renderSubjects(subjects);
  } catch (err) {
    subjectGrid.innerHTML = '<p>Lỗi tải danh sách môn học. Hãy chắc chắn bạn đang chạy web bằng Live Server!</p>';
    console.error(err);
  }
}

function showView(viewName) {
  Object.values(views).forEach(v => v.classList.add('hidden'));
  views[viewName].classList.remove('hidden');
  if (viewName !== 'quiz') stopTimer();
  if (viewName !== 'handbook') stopSimAutoPlay();
}

function getSelectedMode() {
  const checked = document.querySelector('input[name="quiz-mode"]:checked');
  return checked ? checked.value : 'chill';
}

// ===== TRANG CHỦ: MÔN HỌC & TÌM KIẾM =====
function renderSubjects(list) {
  subjectGrid.innerHTML = '';
  if (list.length === 0) {
    subjectGrid.innerHTML = '<p class="subtitle">Không tìm thấy môn học nào.</p>';
    return;
  }

  list.forEach(sub => {
    const card = document.createElement('div');
    card.className = 'subject-card';
    card.innerHTML = `
      <h3>${sub.name}</h3>
      <p>${sub.description || ''}</p>
      <div class="subject-meta">📂 ${sub.chapters.length} chương</div>
    `;
    card.addEventListener('click', () => openSubject(sub));
    subjectGrid.appendChild(card);
  });
}

// ===== TRANG MÔN HỌC: CHỌN CHƯƠNG / SỔ TAY =====
function openSubject(sub) {
  currentSubject = sub;
  document.getElementById('subject-title').textContent = sub.name;
  document.getElementById('subject-desc').textContent = sub.description || '';
  renderSubjectContentByMode();
  showView('subject');
}

function renderSubjectContentByMode() {
  if (!currentSubject) return;
  const mode = getSelectedMode();
  const shuffleOpts = document.getElementById('quiz-shuffle-options');
  const sectionTitle = document.getElementById('chapter-section-title');

  chapterList.innerHTML = '';

  if (mode === 'handbook') {
    shuffleOpts.classList.add('hidden');
    sectionTitle.textContent = 'Sổ tay & Mô tả thuật toán';

    const openHandbookItem = document.createElement('div');
    openHandbookItem.className = 'chapter-item chapter-all';
    openHandbookItem.innerHTML = `<span>📖 Mở sổ tay tóm tắt & chạy thuật toán</span><span>→</span>`;
    openHandbookItem.addEventListener('click', () => openHandbook(0));
    chapterList.appendChild(openHandbookItem);

    loadHandbookData().then(topics => {
      topics.forEach((t, idx) => {
        const item = document.createElement('div');
        item.className = 'chapter-item';
        item.innerHTML = `<span>${t.chapter}: ${t.title}</span><span>→</span>`;
        item.addEventListener('click', () => openHandbook(idx));
        chapterList.appendChild(item);
      });
    });
    return;
  }

  shuffleOpts.classList.remove('hidden');
  sectionTitle.textContent = '';

  // Mục làm tất cả các chương
  const allItem = document.createElement('div');
  allItem.className = 'chapter-item chapter-all';
  allItem.innerHTML = `<span> Tổng hợp </span><span>→</span>`;
  allItem.addEventListener('click', () => startQuizAll(currentSubject));
  chapterList.appendChild(allItem);

  // Mục ôn lại câu hay sai (nếu có)
  const wrongIds = getWrongIds(currentSubject.id);
  if (wrongIds.length > 0) {
    const wrongItem = document.createElement('div');
    wrongItem.className = 'chapter-item';
    wrongItem.innerHTML = `<span> câu sai (${wrongIds.length} câu)</span><span>→</span>`;
    wrongItem.addEventListener('click', () => startQuizWrongSaved(currentSubject, wrongIds));
    chapterList.appendChild(wrongItem);
  }

  // Danh sách từng chương
  currentSubject.chapters.forEach(chap => {
    const item = document.createElement('div');
    item.className = 'chapter-item';
    item.innerHTML = `<span>${chap.title}</span><span>→</span>`;
    item.addEventListener('click', () => startQuizChapter(chap));
    chapterList.appendChild(item);
  });
}

// ===== SỔ TAY & CHẠY MÔ TẢ THUẬT TOÁN =====
async function loadHandbookData() {
  if (handbookTopics.length > 0) return handbookTopics;
  try {
    const res = await fetch('data/dsa/handbook.json');
    handbookTopics = await res.json();
    return handbookTopics;
  } catch (err) {
    console.error('Lỗi tải data/dsa/handbook.json:', err);
    handbookTopics = [];
    return [];
  }
}

async function openHandbook(startIdx = 0) {
  const topics = await loadHandbookData();
  if (!topics.length) {
    alert('Chưa có dữ liệu trong data/dsa-handbook.json');
    return;
  }

  currentTopicIndex = Math.max(0, Math.min(startIdx, topics.length - 1));
  simStepIndex = 0;
  stopSimAutoPlay();

  document.getElementById('handbook-title').textContent = `Sổ tay ${currentSubject ? currentSubject.name : 'DSA'}`;
  document.getElementById('handbook-subtitle').textContent =
    'Tóm tắt trọng tâm, độ phức tạp và mô tả từng bước thuật toán';

  renderHandbookTopicList();
  renderCurrentTopic();
  showView('handbook');
}

function renderHandbookTopicList() {
  const listEl = document.getElementById('handbook-topic-list');
  listEl.innerHTML = '';

  handbookTopics.forEach((t, idx) => {
    const btn = document.createElement('button');
    btn.className = 'handbook-topic-btn';
    if (idx === currentTopicIndex) btn.classList.add('active');
    btn.textContent = `${t.chapter} • ${t.title}`;
    btn.addEventListener('click', () => {
      stopSimAutoPlay();
      currentTopicIndex = idx;
      simStepIndex = 0;
      renderHandbookTopicList();
      renderCurrentTopic();
    });
    listEl.appendChild(btn);
  });
}

function renderCurrentTopic() {
  const topic = handbookTopics[currentTopicIndex];
  if (!topic) return;

  document.getElementById('topic-heading').textContent = topic.title;
  document.getElementById('topic-complexity').textContent = topic.complexity || '';
  document.getElementById('topic-summary').textContent = topic.summary || '';

  const pointsEl = document.getElementById('topic-key-points');
  pointsEl.innerHTML = '';
  (topic.keyPoints || []).forEach(pt => {
    const li = document.createElement('li');
    li.innerHTML = formatText(pt);
    pointsEl.appendChild(li);
  });

  renderSimStep();
  renderMath(document.getElementById('view-handbook'));
}

function renderSimStep() {
  const topic = handbookTopics[currentTopicIndex];
  const steps = (topic && topic.steps) || [];
  const counterEl = document.getElementById('sim-step-counter');
  const visualEl = document.getElementById('sim-visual');
  const descEl = document.getElementById('sim-step-desc');

  if (!steps.length) {
    counterEl.textContent = 'Bước 0 / 0';
    visualEl.innerHTML = '<span class="subtitle">Chưa có kịch bản bước chạy.</span>';
    descEl.textContent = '';
    return;
  }

  simStepIndex = Math.max(0, Math.min(simStepIndex, steps.length - 1));
  const step = steps[simStepIndex];

  counterEl.textContent = `Bước ${simStepIndex + 1} / ${steps.length}`;
  visualEl.innerHTML = '';

  (step.cells || []).forEach(c => {
    const cell = document.createElement('div');
    cell.className = 'sim-cell';
    if (c.state) cell.classList.add(c.state);
    cell.textContent = c.value;
    visualEl.appendChild(cell);
  });

  descEl.innerHTML = formatText(step.description || '');
  document.getElementById('btn-sim-prev').disabled = simStepIndex === 0;
  document.getElementById('btn-sim-next').disabled = simStepIndex === steps.length - 1;
}

function stopSimAutoPlay() {
  clearInterval(simPlayInterval);
  simPlayInterval = null;
  const btnPlay = document.getElementById('btn-sim-play');
  if (btnPlay) btnPlay.textContent = 'Chạy';
}

function toggleSimAutoPlay() {
  const topic = handbookTopics[currentTopicIndex];
  const steps = (topic && topic.steps) || [];
  if (!steps.length) return;

  if (simPlayInterval) {
    stopSimAutoPlay();
    return;
  }

  const btnPlay = document.getElementById('btn-sim-play');
  btnPlay.textContent = 'Tạm dừng';

  if (simStepIndex >= steps.length - 1) {
    simStepIndex = 0;
    renderSimStep();
  }

  simPlayInterval = setInterval(() => {
    if (simStepIndex < steps.length - 1) {
      simStepIndex++;
      renderSimStep();
    } else {
      stopSimAutoPlay();
    }
  }, 1100);
}

// ===== TẢI CÂU HỎI & BẮT ĐẦU LÀM BÀI =====
async function startQuizChapter(chapter) {
  try {
    const res = await fetch(chapter.file);
    const data = await res.json();
    initQuiz(data, `${currentSubject.name} - ${chapter.title}`);
  } catch (err) {
    alert('Không thể tải file câu hỏi: ' + chapter.file);
    console.error(err);
  }
}

async function startQuizAll(sub) {
  try {
    const allData = await Promise.all(
      sub.chapters.map(c => fetch(c.file).then(r => r.json()))
    );
    const merged = allData.flat();
    initQuiz(merged, `${sub.name} - Tất cả các chương`);
  } catch (err) {
    alert('Lỗi khi tải dữ liệu tổng hợp.');
    console.error(err);
  }
}

async function startQuizWrongSaved(sub, wrongIds) {
  try {
    const allData = await Promise.all(
      sub.chapters.map(c => fetch(c.file).then(r => r.json()))
    );
    const filtered = allData.flat().filter(q => wrongIds.includes(q.id));
    if (filtered.length === 0) {
      alert('Không tìm thấy câu hỏi nào!');
      return;
    }
    initQuiz(filtered, `${sub.name} - Câu hay sai`);
  } catch (err) {
    alert('Lỗi khi tải các câu hay sai.');
  }
}

function initQuiz(rawQuestions, title) {
  const selectedMode = getSelectedMode();
  quizMode = selectedMode === 'exam' ? 'exam' : 'chill';
  const shuffleQ = document.getElementById('opt-shuffle-q').checked;
  const shuffleA = document.getElementById('opt-shuffle-a').checked;

  // Sao chép dữ liệu để không ảnh hưởng mảng gốc
  questions = rawQuestions.map(q => ({
    ...q,
    options: [...q.options]
  }));

  if (shuffleQ) shuffleArray(questions);

  if (shuffleA) {
    questions.forEach(q => {
      const mapped = q.options.map((text, idx) => ({
        text,
        isCorrect: idx === q.answer
      }));
      shuffleArray(mapped);
      q.options = mapped.map(m => m.text);
      q.answer = mapped.findIndex(m => m.isCorrect);
    });
  }

  currentIndex = 0;
  userAnswers = new Array(questions.length).fill(null);
  stagedAnswers = new Array(questions.length).fill(null);
  flaggedQuestions.clear();
  isReviewMode = false;

  resetTimer();
  document.getElementById('quiz-info').textContent = title;
  showView('quiz');
  renderQuestion();
  renderPalette();
}

// ===== HIỂN THỊ CÂU HỎI =====
function renderQuestion() {
  const q = questions[currentIndex];
  const userAns = userAnswers[currentIndex];
  const stagedAns = stagedAnswers[currentIndex];

  document.getElementById('question-counter').textContent = `Câu ${currentIndex + 1} / ${questions.length}`;

  // Nút đánh dấu
  const btnFlag = document.getElementById('btn-flag');
  btnFlag.classList.toggle('flagged', flaggedQuestions.has(currentIndex));

  // Nội dung câu hỏi
  const qTextEl = document.getElementById('question-text');
  qTextEl.innerHTML = formatText(q.question);

  // Hình ảnh (nếu có)
  const imgEl = document.getElementById('question-image');
  if (q.image) {
    if (q.image.trim().startsWith('<svg')) {
      imgEl.innerHTML = q.image;
    } else {
      imgEl.innerHTML = `<img src="${q.image}" alt="Hình minh họa" style="max-width:100%; border-radius:8px;">`;
    }
    imgEl.style.display = 'block';
  } else {
    imgEl.style.display = 'none';
  }

  // Đoạn code (nếu có)
  const codeWrap = document.getElementById('question-code-wrap');
  const codeEl = document.getElementById('question-code');
  if (q.code) {
    codeEl.textContent = q.code;
    codeEl.removeAttribute('data-highlighted');
    codeWrap.classList.remove('hidden');
    if (typeof hljs !== 'undefined') hljs.highlightElement(codeEl);
  } else {
    codeWrap.classList.add('hidden');
  }

  // Danh sách đáp án
  const optionsEl = document.getElementById('options-list');
  optionsEl.innerHTML = '';

  const showResultNow = isReviewMode || (quizMode === 'chill' && userAns !== null);
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  q.options.forEach((optText, idx) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `<strong>${letters[idx]}.</strong> ${formatText(optText)}`;

    if (showResultNow) {
      btn.disabled = true;
      if (idx === q.answer) btn.classList.add('correct');
      else if (idx === userAns) btn.classList.add('wrong');
    } else if (quizMode === 'chill') {
      if (stagedAns === idx) btn.classList.add('selected');
    } else if (userAns === idx) {
      btn.classList.add('selected');
    }

    btn.addEventListener('click', () => handleOptionClick(idx));
    optionsEl.appendChild(btn);
  });

  // Lời giải thích
  const expBox = document.getElementById('explanation-box');
  const expText = document.getElementById('explanation-text');
  if (showResultNow && q.explanation) {
    expText.innerHTML = formatText(q.explanation);
    expBox.classList.remove('hidden');
  } else {
    expBox.classList.add('hidden');
  }

  // Nút điều hướng < >
  document.getElementById('btn-prev').disabled = currentIndex === 0;
  document.getElementById('btn-next').disabled = currentIndex === questions.length - 1;

  // Nút kết thúc / nộp bài nằm ở danh sách câu hỏi
  const btnSubmit = document.getElementById('btn-submit');
  if (isReviewMode) {
    btnSubmit.textContent = 'Xem lại điểm';
  } else {
    btnSubmit.textContent = 'Kết thúc';
  }
  btnSubmit.classList.remove('hidden');

  // Render công thức toán học (KaTeX)
  renderMath(document.querySelector('.quiz-main'));
  renderPalette();
}

function handleOptionClick(idx) {
  if (isReviewMode) return;
  if (quizMode === 'chill' && userAnswers[currentIndex] !== null) return;

  if (quizMode === 'chill') {
    stagedAnswers[currentIndex] = idx;
    renderQuestion();
  } else {
    selectOption(idx);
  }
}

function confirmChillAnswer() {
  if (isReviewMode || quizMode !== 'chill') return false;
  if (userAnswers[currentIndex] !== null) return false;

  const chosen = stagedAnswers[currentIndex];
  if (chosen === null || chosen === undefined) return false;

  selectOption(chosen);
  return true;
}

function selectOption(idx) {
  if (isReviewMode) return;
  if (quizMode === 'chill' && userAnswers[currentIndex] !== null) return;

  userAnswers[currentIndex] = idx;
  stagedAnswers[currentIndex] = idx;

  // Cập nhật danh sách câu hay sai trong localStorage
  const q = questions[currentIndex];
  if (quizMode === 'chill' && currentSubject) {
    if (idx !== q.answer) saveWrongId(currentSubject.id, q.id);
    else removeWrongId(currentSubject.id, q.id);
  }

  renderQuestion();
}

function goPrevQuestion() {
  if (currentIndex > 0) {
    currentIndex--;
    renderQuestion();
  }
}

function goNextQuestion() {
  if (currentIndex < questions.length - 1) {
    currentIndex++;
    renderQuestion();
  }
}

function renderPalette() {
  const palette = document.getElementById('question-palette');
  palette.innerHTML = '';

  questions.forEach((q, idx) => {
    const btn = document.createElement('button');
    btn.className = 'palette-btn';
    btn.textContent = idx + 1;

    if (idx === currentIndex) btn.classList.add('current');
    if (flaggedQuestions.has(idx)) btn.classList.add('flagged');

    const ans = userAnswers[idx];
    if (ans !== null) {
      if (isReviewMode || quizMode === 'chill') {
        btn.classList.add(ans === q.answer ? 'correct' : 'wrong');
      } else {
        btn.classList.add('answered');
      }
    }

    btn.addEventListener('click', () => {
      currentIndex = idx;
      renderQuestion();
    });
    palette.appendChild(btn);
  });
}

// ===== NỘP BÀI & KẾT QUẢ =====
function submitQuiz() {
  stopTimer();
  let correctCount = 0;

  questions.forEach((q, idx) => {
    const ans = userAnswers[idx];
    if (ans === q.answer) {
      correctCount++;
      if (currentSubject) removeWrongId(currentSubject.id, q.id);
    } else if (ans !== null && currentSubject) {
      saveWrongId(currentSubject.id, q.id);
    }
  });

  document.getElementById('result-score').textContent = `${correctCount} / ${questions.length}`;
  document.getElementById('result-time').textContent =
    timerSeconds > 0 ? `Thời gian làm bài: ${formatTime(timerSeconds)}` : 'Không bật đồng hồ bấm giờ';

  const hasWrong = correctCount < questions.length;
  document.getElementById('btn-retry-wrong').classList.toggle('hidden', !hasWrong);

  showView('result');
}

// ===== ĐỒNG HỒ BẤM GIỜ =====
function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function toggleTimer() {
  const btn = document.getElementById('btn-timer-toggle');
  if (isTimerRunning) {
    stopTimer();
    btn.textContent = 'Tiếp tục';
  } else {
    isTimerRunning = true;
    btn.textContent = 'Tạm dừng';
    timerInterval = setInterval(() => {
      timerSeconds++;
      document.getElementById('timer-display').textContent = formatTime(timerSeconds);
    }, 1000);
  }
}

function stopTimer() {
  clearInterval(timerInterval);
  isTimerRunning = false;
}

function resetTimer() {
  stopTimer();
  timerSeconds = 0;
  document.getElementById('timer-display').textContent = '00:00';
  document.getElementById('btn-timer-toggle').textContent = 'Bắt đầu';
}

// ===== LƯU CÂU HAY SAI (LOCALSTORAGE) =====
function getWrongIds(subjectId) {
  const data = JSON.parse(localStorage.getItem('wrong_questions') || '{}');
  return data[subjectId] || [];
}

function saveWrongId(subjectId, qId) {
  const data = JSON.parse(localStorage.getItem('wrong_questions') || '{}');
  if (!data[subjectId]) data[subjectId] = [];
  if (!data[subjectId].includes(qId)) {
    data[subjectId].push(qId);
    localStorage.setItem('wrong_questions', JSON.stringify(data));
  }
}

function removeWrongId(subjectId, qId) {
  const data = JSON.parse(localStorage.getItem('wrong_questions') || '{}');
  if (data[subjectId]) {
    data[subjectId] = data[subjectId].filter(id => id !== qId);
    localStorage.setItem('wrong_questions', JSON.stringify(data));
  }
}

// ===== TIỆN ÍCH =====
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function renderMath(el) {
  if (typeof renderMathInElement === 'function') {
    renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }
}

// ===== GẮN SỰ KIỆN NÚT BẤM & BÀN PHÍM =====
function bindEvents() {
  document.getElementById('btn-home').addEventListener('click', () => showView('home'));
  document.getElementById('btn-back-home').addEventListener('click', () => showView('home'));
  document.getElementById('btn-back-subject').addEventListener('click', () => openSubject(currentSubject));
  document.getElementById('btn-back-subject-from-handbook').addEventListener('click', () => openSubject(currentSubject));
  document.getElementById('btn-result-back').addEventListener('click', () => openSubject(currentSubject));

  document.querySelectorAll('input[name="quiz-mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
      renderSubjectContentByMode();
    });
  });

  // Điều khiển sổ tay mô phỏng
  document.getElementById('btn-sim-prev').addEventListener('click', () => {
    stopSimAutoPlay();
    if (simStepIndex > 0) {
      simStepIndex--;
      renderSimStep();
    }
  });

  document.getElementById('btn-sim-next').addEventListener('click', () => {
    stopSimAutoPlay();
    const topic = handbookTopics[currentTopicIndex];
    const steps = (topic && topic.steps) || [];
    if (simStepIndex < steps.length - 1) {
      simStepIndex++;
      renderSimStep();
    }
  });

  document.getElementById('btn-sim-play').addEventListener('click', toggleSimAutoPlay);
  document.getElementById('btn-sim-reset').addEventListener('click', () => {
    stopSimAutoPlay();
    simStepIndex = 0;
    renderSimStep();
  });

  btnTheme.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    btnTheme.textContent = next === 'dark' ? '☀️' : '🌙';
  });

  searchInput.addEventListener('input', (e) => {
    const keyword = e.target.value.toLowerCase().trim();
    const filtered = subjects.filter(s =>
      s.name.toLowerCase().includes(keyword) ||
      (s.description && s.description.toLowerCase().includes(keyword))
    );
    showView('home');
    renderSubjects(filtered);
  });

  document.getElementById('btn-timer-toggle').addEventListener('click', toggleTimer);
  document.getElementById('btn-timer-reset').addEventListener('click', resetTimer);

  document.getElementById('btn-flag').addEventListener('click', () => {
    if (flaggedQuestions.has(currentIndex)) flaggedQuestions.delete(currentIndex);
    else flaggedQuestions.add(currentIndex);
    renderQuestion();
  });

  document.getElementById('btn-prev').addEventListener('click', goPrevQuestion);
  document.getElementById('btn-next').addEventListener('click', goNextQuestion);

  document.getElementById('btn-submit').addEventListener('click', () => {
    if (isReviewMode) {
      showView('result');
    } else {
      submitQuiz();
    }
  });

  document.getElementById('btn-review-all').addEventListener('click', () => {
    isReviewMode = true;
    currentIndex = 0;
    showView('quiz');
    renderQuestion();
  });

  document.getElementById('btn-retry-wrong').addEventListener('click', () => {
    const wrongOnly = questions.filter((q, idx) => userAnswers[idx] !== q.answer);
    initQuiz(wrongOnly, 'Làm lại các câu sai');
  });

  // Phím tắt khi đang làm bài
  document.addEventListener('keydown', (e) => {
    if (views.quiz.classList.contains('hidden')) return;

    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrevQuestion();
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNextQuestion();
      return;
    }

    const q = questions[currentIndex];
    if (!q) return;

    // Phím 1, 2, 3, 4... chọn đáp án
    if (/^[1-9]$/.test(e.key)) {
      const optIdx = Number(e.key) - 1;
      if (optIdx < q.options.length) {
        e.preventDefault();
        handleOptionClick(optIdx);
      }
      return;
    }

    // Phím Enter: xác nhận đáp án (nếu đang chọn tạm), hoặc sang câu tiếp theo
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!isReviewMode && quizMode === 'chill' && userAnswers[currentIndex] === null) {
        if (stagedAnswers[currentIndex] !== null) {
          confirmChillAnswer();
        }
        return;
      }

      if (currentIndex < questions.length - 1) {
        goNextQuestion();
      }
    }
  });
}

function formatText(str) {
  if (!str) return '';
  return str
    .replace(/`([^`]+)`/g, (_, code) => {
      const safe = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<code style="background:#1e293b;padding:2px 6px;border-radius:4px;color:#38bdf8;font-family:monospace">${safe}</code>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}