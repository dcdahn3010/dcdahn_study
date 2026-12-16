// ===== TRẠNG THÁI ỨNG DỤNG =====
let subjects = [];
let currentSubject = null;
let questions = [];
let currentIndex = 0;
let userAnswers = [];
let flaggedQuestions = new Set();
let quizMode = 'chill'; // 'chill' | 'exam' | 'handbook'
let isReviewMode = false;

// Trạng thái Sổ tay & Chạy mô tả thuật toán động
let heapBuildMode = 'down'; // 'down' | 'up'
let handbookTopics = [];
let currentTopicIndex = 0;
let generatedSteps = [];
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
    sectionTitle.textContent = 'Sổ tay & Mô phỏng thuật toán';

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

  const allItem = document.createElement('div');
  allItem.className = 'chapter-item chapter-all';
  allItem.innerHTML = `<span> Tổng hợp </span><span>→</span>`;
  allItem.addEventListener('click', () => startQuizAll(currentSubject));
  chapterList.appendChild(allItem);

  const wrongIds = getWrongIds(currentSubject.id);
  if (wrongIds.length > 0) {
    const wrongItem = document.createElement('div');
    wrongItem.className = 'chapter-item';
    wrongItem.innerHTML = `<span> câu sai (${wrongIds.length} câu)</span><span>→</span>`;
    wrongItem.addEventListener('click', () => startQuizWrongSaved(currentSubject, wrongIds));
    chapterList.appendChild(wrongItem);
  }

  currentSubject.chapters.forEach(chap => {
    const item = document.createElement('div');
    item.className = 'chapter-item';
    item.innerHTML = `<span>${chap.title}</span><span>→</span>`;
    item.addEventListener('click', () => startQuizChapter(chap));
    chapterList.appendChild(item);
  });
}

// ===== SỔ TAY & BỘ SINH BƯỚC CHẠY THUẬT TOÁN ĐỘNG =====
async function loadHandbookData() {
  const handbookUrl =
    (currentSubject && currentSubject.handbook) ||
    `data/${currentSubject && currentSubject.id ? currentSubject.id : 'dsa'}/handbook.json`;

  try {
    const res = await fetch(handbookUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    handbookTopics = await res.json();
    return handbookTopics;
  } catch (err) {
    console.error('Lỗi tải dữ liệu sổ tay:', handbookUrl, err);
    handbookTopics = [];
    return [];
  }
}

async function openHandbook(startIdx = 0) {
  handbookTopics = [];
  const topics = await loadHandbookData();
  if (!topics.length) {
    alert(`Chưa có dữ liệu sổ tay cho môn ${currentSubject ? currentSubject.name : 'này'}.`);
    return;
  }

  currentTopicIndex = Math.max(0, Math.min(startIdx, topics.length - 1));
  stopSimAutoPlay();

  document.getElementById('handbook-title').textContent =
    `Sổ tay ${currentSubject ? currentSubject.name : ''}`;
  document.getElementById('handbook-subtitle').textContent =
    'Tóm tắt trọng tâm, công thức & khái niệm cốt lõi';

  renderHandbookTopicList();
  setupTopicInputsAndRun(true);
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
      renderHandbookTopicList();
      setupTopicInputsAndRun(true);
    });
    listEl.appendChild(btn);
  });
}

function setupTopicInputsAndRun(resetDefaults = true) {
  const topic = handbookTopics[currentTopicIndex];
  if (!topic) return;

  document.getElementById('topic-heading').textContent = topic.title;
  document.getElementById('topic-complexity').textContent = topic.complexity || topic.formula || '';
  document.getElementById('topic-summary').innerHTML = formatText(topic.summary || '');

  const pointsEl = document.getElementById('topic-key-points');
  pointsEl.innerHTML = '';
  (topic.keyPoints || []).forEach(pt => {
    const li = document.createElement('li');
    li.innerHTML = formatText(pt).replace(/\n/g, '<br>');
    pointsEl.appendChild(li);
  });

  const isDsa = !currentSubject || currentSubject.id === 'dsa';
  const simCard = document.querySelector('#view-handbook .sim-card');
  if (simCard) {
    simCard.classList.toggle('hidden', !isDsa);
  }

  if (!isDsa) {
    stopSimAutoPlay();
    generatedSteps = [];
    simStepIndex = 0;
    renderMath(document.getElementById('view-handbook'));
    return;
  }

  const mainInput = document.getElementById('sim-custom-input');
  const targetInput = document.getElementById('sim-target-input');
  const avlPresets = document.getElementById('sim-avl-presets');
  const heapModes = document.getElementById('sim-heap-modes');
  const randomModeSelect = document.getElementById('sim-random-mode');
  targetInput.classList.add('hidden');
  if (avlPresets) avlPresets.classList.toggle('hidden', topic.id !== 'avl');
  if (heapModes) heapModes.classList.toggle('hidden', topic.id !== 'heap-sort');

  document.querySelectorAll('.sim-heap-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-heap-mode') === heapBuildMode);
  });

  const SORTING_TOPIC_IDS = new Set([
    'selection-sort',
    'insertion-sort',
    'bubble-sort',
    'quick-sort',
    'heap-sort',
    'merge-sort',
    'shell-sort'
  ]);
  const isSortTopic = SORTING_TOPIC_IDS.has(topic.id);
  if (randomModeSelect) {
    randomModeSelect.classList.toggle('hidden', !isSortTopic);
    if (!isSortTopic || resetDefaults) {
      randomModeSelect.value = 'normal';
    }
  }

  if (resetDefaults) {
    switch (topic.id) {
      case 'stack':
        mainInput.placeholder = 'Dãy số đẩy vào Stack (VD: 12, 7, 25, 4)';
        mainInput.value = '12, 7, 25, 4';
        break;
      case 'queue':
        mainInput.placeholder = 'Dãy phần tử vào Queue (VD: 10, 20, 30, 40)';
        mainInput.value = '10, 20, 30, 40';
        break;
      case 'binary-search':
        mainInput.placeholder = 'Mảng số (VD: 2, 5, 9, 14, 20, 27, 35)';
        mainInput.value = '2, 5, 9, 14, 20, 27, 35';
        targetInput.classList.remove('hidden');
        targetInput.placeholder = 'Target';
        targetInput.value = '27';
        break;
      case 'selection-sort':
        mainInput.placeholder = 'Mảng cần sắp xếp (VD: 29, 10, 14, 37, 13)';
        mainInput.value = '29, 10, 14, 37, 13';
        break;
      case 'insertion-sort':
        mainInput.placeholder = 'Mảng cần sắp xếp (VD: 12, 11, 13, 5, 6)';
        mainInput.value = '12, 11, 13, 5, 6';
        break;
      case 'bubble-sort':
        mainInput.placeholder = 'Mảng cần sắp xếp (VD: 6, 2, 8, 4, 1)';
        mainInput.value = '6, 2, 8, 4, 1';
        break;
      case 'quick-sort':
        mainInput.placeholder = 'Mảng cần phân hoạch (VD: 10, 80, 30, 90, 40, 50)';
        mainInput.value = '10, 80, 30, 90, 40, 50';
        break;
      case 'heap-sort':
        mainInput.placeholder = 'Mảng cần vun đống (VD: 4, 10, 3, 5, 1, 8)';
        mainInput.value = '4, 10, 3, 5, 1, 8';
        break;
      case 'bst':
        mainInput.placeholder = 'Dãy khóa chèn BST (VD: 20, 10, 30, 25, 5, 35)';
        mainInput.value = '20, 10, 30, 25, 5, 35';
        break;
      case 'avl':
        mainInput.placeholder = 'Dãy khóa chèn AVL (VD: 30, 20, 10, 25, 28)';
        mainInput.value = '30, 20, 10, 25, 28';
        break;
      case 'dfs':
      case 'bfs':
        mainInput.placeholder = 'Đỉnh bắt đầu (0 đến 5, VD: 0)';
        mainInput.value = '0';
        break;
      default:
        mainInput.value = '5, 3, 8, 1, 4';
    }
  } else if (topic.id === 'binary-search') {
    targetInput.classList.remove('hidden');
  }

  buildDynamicSteps();
  renderMath(document.getElementById('view-handbook'));
}

function buildBalancedQuickSort(sorted) {
  if (sorted.length <= 1) return [...sorted];
  const mid = Math.floor(sorted.length / 2);
  const pivot = sorted[mid];
  const left = buildBalancedQuickSort(sorted.slice(0, mid));
  const right = buildBalancedQuickSort(sorted.slice(mid + 1));
  const rightPre = right.length > 1 ? [right[right.length - 1], ...right.slice(0, -1)] : right;
  return [...left, ...rightPre, pivot];
}

function randomizeTopicInputs() {
  const topic = handbookTopics[currentTopicIndex];
  if (!topic) return;
  const mainInput = document.getElementById('sim-custom-input');
  const targetInput = document.getElementById('sim-target-input');
  const randomModeSelect = document.getElementById('sim-random-mode');

  const SORTING_TOPIC_IDS = new Set([
    'selection-sort',
    'insertion-sort',
    'bubble-sort',
    'quick-sort',
    'heap-sort',
    'merge-sort',
    'shell-sort'
  ]);

  const randArr = (len, min = 1, max = 50) => {
    const set = new Set();
    while (set.size < len) {
      set.add(Math.floor(Math.random() * (max - min + 1)) + min);
    }
    return [...set];
  };

  const isSortTopic = SORTING_TOPIC_IDS.has(topic.id);
  const mode = isSortTopic && randomModeSelect ? randomModeSelect.value : 'normal';

  if (isSortTopic && (mode === 'best' || mode === 'worst')) {
    const currentLen = mainInput.value
      .split(/[\s,;]+/)
      .map(s => s.trim())
      .filter(Boolean).length || 6;
    const maxLen = topic.id === 'heap-sort' ? 15 : 9;
    const len = Math.max(3, Math.min(currentLen, maxLen));

    const sortedAsc = randArr(len, 1, 90).sort((a, b) => a - b);
    let arr;

    if (topic.id === 'quick-sort') {
      // Lomuto lấy phần tử cuối làm pivot: chia đôi cân bằng là Best, đã sắp xếp là Worst
      arr = mode === 'best' ? buildBalancedQuickSort(sortedAsc) : sortedAsc;
    } else if (topic.id === 'heap-sort') {
      // Mảng giảm dần đã thỏa Max-Heap sẵn (0 swap khi dựng heap)
      arr = mode === 'best' ? [...sortedAsc].reverse() : sortedAsc;
    } else if (topic.id === 'selection-sort' && mode === 'worst') {
      // Đưa phần tử nhỏ nhất ra cuối để gây tối đa (n - 1) lần đổi chỗ
      arr = [...sortedAsc.slice(1), sortedAsc[0]];
    } else {
      // Insertion Sort & Bubble Sort: tăng dần là Best, giảm dần là Worst
      arr = mode === 'best' ? sortedAsc : [...sortedAsc].reverse();
    }

    mainInput.value = arr.join(', ');
    stopSimAutoPlay();
    buildDynamicSteps();
    return;
  }

  if (topic.id === 'binary-search') {
    const arr = randArr(7, 2, 60).sort((a, b) => a - b);
    mainInput.value = arr.join(', ');
    const pickExisting = Math.random() < 0.75;
    targetInput.value = pickExisting
      ? String(arr[Math.floor(Math.random() * arr.length)])
      : String(Math.floor(Math.random() * 60) + 1);
  } else if (topic.id === 'dfs' || topic.id === 'bfs') {
    mainInput.value = String(Math.floor(Math.random() * 6));
  } else if (topic.id === 'avl' || topic.id === 'bst') {
    mainInput.value = randArr(6, 5, 60).join(', ');
  } else {
    mainInput.value = randArr(6, 1, 45).join(', ');
  }

  stopSimAutoPlay();
  buildDynamicSteps();
}

function parseNumberList(raw, fallback, maxLen = 9) {
  const nums = raw
    .split(/[\s,;]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter(n => !Number.isNaN(n));
  return nums.length > 0 ? nums.slice(0, maxLen) : fallback;
}

function buildDynamicSteps(syncInputText = true) {
  const topic = handbookTopics[currentTopicIndex];
  if (!topic) return;

  const rawInput = document.getElementById('sim-custom-input').value;
  const rawTarget = document.getElementById('sim-target-input').value;

  switch (topic.id) {
    case 'stack':
      generatedSteps = genStackSteps(parseNumberList(rawInput, [12, 7, 25, 4]));
      break;
    case 'queue':
      generatedSteps = genQueueSteps(parseNumberList(rawInput, [10, 20, 30, 40]));
      break;
    case 'binary-search': {
      const arr = parseNumberList(rawInput, [2, 5, 9, 14, 20, 27, 35]).sort((a, b) => a - b);
      if (syncInputText) {
        document.getElementById('sim-custom-input').value = arr.join(', ');
      }
      const trimmedTarget = rawTarget.trim();
      const target = trimmedTarget === '' ? NaN : Number(trimmedTarget);
      generatedSteps = genBinarySearchSteps(arr, Number.isNaN(target) ? arr[Math.floor(arr.length / 2)] : target);
      break;
    }
    case 'selection-sort':
      generatedSteps = genSelectionSortSteps(parseNumberList(rawInput, [29, 10, 14, 37, 13]));
      break;
    case 'insertion-sort':
      generatedSteps = genInsertionSortSteps(parseNumberList(rawInput, [12, 11, 13, 5, 6]));
      break;
    case 'bubble-sort':
      generatedSteps = genBubbleSortSteps(parseNumberList(rawInput, [6, 2, 8, 4, 1]));
      break;
    case 'quick-sort':
      generatedSteps = genQuickSortSteps(parseNumberList(rawInput, [10, 80, 30, 90, 40, 50]));
      break;
    case 'heap-sort': {
      const arr = parseNumberList(rawInput, [4, 10, 3, 5, 1, 8], 15);
      generatedSteps = window.HeapSim
        ? window.HeapSim.buildSteps(arr, heapBuildMode)
        : genHeapSortSteps(arr);
      break;
    }
    case 'bst': {
      const keys = parseNumberList(rawInput, [20, 10, 30, 25, 5, 35]);
      generatedSteps = window.TreeSim ? window.TreeSim.buildBstSteps(keys) : [];
      break;
    }
    case 'avl': {
      const keys = parseNumberList(rawInput, [30, 20, 10, 25, 28]);
      generatedSteps = window.TreeSim ? window.TreeSim.buildAvlSteps(keys) : [];
      break;
    }
    case 'dfs': {
      const start = Math.max(0, Math.min(5, Number(rawInput.trim()) || 0));
      generatedSteps = window.GraphSim ? window.GraphSim.buildDfsSteps(start) : [];
      break;
    }
    case 'bfs': {
      const start = Math.max(0, Math.min(5, Number(rawInput.trim()) || 0));
      generatedSteps = window.GraphSim ? window.GraphSim.buildBfsSteps(start) : [];
      break;
    }
    default:
      generatedSteps = [];
  }

  simStepIndex = 0;
  renderSimStep();
}

// --- CÁC HÀM SINH TỪNG BƯỚC THUẬT TOÁN MẢNG & SẮP XẾP ---
function genStackSteps(nums) {
  const steps = [];
  const st = [];

  steps.push({
    cells: [{ value: 'Stack rỗng', state: '' }],
    description: `Khởi tạo ngăn xếp rỗng. Chuẩn bị đẩy lần lượt **[${nums.join(', ')}]** vào ngăn xếp.`
  });

  nums.forEach(x => {
    st.push(x);
    steps.push({
      cells: st.map((v, idx) => ({
        value: idx === st.length - 1 ? `${v} (top)` : `${v}`,
        state: idx === st.length - 1 ? 'active' : ''
      })),
      description: `\`push(${x})\`: Đẩy **${x}** vào đỉnh ngăn xếp (kích thước = ${st.length}).`
    });
  });

  while (st.length > 0) {
    const popped = st.pop();
    steps.push({
      cells: st.length
        ? st.map((v, idx) => ({
            value: idx === st.length - 1 ? `${v} (top)` : `${v}`,
            state: idx === st.length - 1 ? 'done' : ''
          }))
        : [{ value: 'Stack rỗng', state: 'done' }],
      description: `\`pop() -> ${popped}\`: Lấy phần tử trên đỉnh **${popped}** ra trước (LIFO).`
    });
  }

  return steps;
}

function genQueueSteps(nums) {
  const steps = [];
  const q = [];

  steps.push({
    cells: [{ value: 'Queue rỗng', state: '' }],
    description: `Khởi tạo hàng đợi rỗng. Chuẩn bị đưa **[${nums.join(', ')}]** vào hàng đợi.`
  });

  nums.forEach(x => {
    q.push(x);
    steps.push({
      cells: q.map((v, idx) => {
        const tag = idx === 0 && q.length === 1 ? '[F/R] ' : idx === 0 ? '[F] ' : idx === q.length - 1 ? '[R] ' : '';
        return {
          value: `${tag}${v}`,
          state: idx === q.length - 1 ? 'active' : ''
        };
      }),
      description: `\`enqueue(${x})\`: Thêm **${x}** vào cuối hàng đợi (\`rear\`).`
    });
  });

  while (q.length > 0) {
    const front = q.shift();
    steps.push({
      cells: q.length
        ? q.map((v, idx) => {
            const tag = idx === 0 && q.length === 1 ? '[F/R] ' : idx === 0 ? '[F] ' : idx === q.length - 1 ? '[R] ' : '';
            return {
              value: `${tag}${v}`,
              state: idx === 0 ? 'done' : ''
            };
          })
        : [{ value: 'Queue rỗng', state: 'done' }],
      description: `\`dequeue() -> ${front}\`: Lấy phần tử ở đầu hàng đợi **${front}** ra trước (FIFO).`
    });
  }

  return steps;
}

function genBinarySearchSteps(arr, target) {
  const steps = [];
  let l = 0;
  let r = arr.length - 1;
  let stepCount = 0;

  while (l <= r) {
    stepCount++;
    const m = Math.floor((l + r) / 2);
    const makeCells = (foundIdx = -1) =>
      arr.map((v, idx) => {
        const tags = [];
        if (idx === l) tags.push('L');
        if (idx === m) tags.push('M');
        if (idx === r) tags.push('R');
        const suffix = tags.length ? ` [${tags.join(',')}]` : '';
        let state = '';
        if (idx === foundIdx) state = 'done';
        else if (idx === m) state = 'compare';
        else if (idx >= l && idx <= r) state = 'active';
        return { value: `${v}${suffix}`, state };
      });

    if (arr[m] === target) {
      steps.push({
        cells: makeCells(m),
        description: `Lần chia ${stepCount}: \`L=${l}, R=${r}, M=${m}\` -> \`a[${m}] = ${arr[m]} == ${target}\`. **Tìm thấy** tại chỉ số \`${m}\`!`
      });
      return steps;
    }

    if (arr[m] < target) {
      steps.push({
        cells: makeCells(),
        description: `Lần chia ${stepCount}: \`L=${l}, R=${r}, M=${m}\` -> \`a[${m}] = ${arr[m]} < ${target}\`, bỏ nửa trái và cập nhật \`L = M + 1 = ${m + 1}\`.`
      });
      l = m + 1;
    } else {
      steps.push({
        cells: makeCells(),
        description: `Lần chia ${stepCount}: \`L=${l}, R=${r}, M=${m}\` -> \`a[${m}] = ${arr[m]} > ${target}\`, bỏ nửa phải và cập nhật \`R = M - 1 = ${m - 1}\`.`
      });
      r = m - 1;
    }
  }

  steps.push({
    cells: arr.map(v => ({ value: `${v}`, state: '' })),
    description: `\`L = ${l} > R = ${r}\`: Khoảng tìm kiếm rỗng, **không tìm thấy** \`${target}\` trong mảng.`
  });
  return steps;
}

// 1) SELECTION SORT (CÓ ĐẾM LẦN ĐỔI CHỖ)
function genSelectionSortSteps(inputArr) {
  const a = [...inputArr];
  const n = a.length;
  const steps = [];
  let swapCount = 0;

  steps.push({
    isSort: true,
    swapCount,
    cells: a.map(v => ({ value: `${v}`, state: '' })),
    description: `Mảng ban đầu: **[${a.join(', ')}]**. Số lần đổi chỗ = **0**.`
  });

  for (let i = 0; i < n - 1; i++) {
    let minIdx = i;
    steps.push({
      isSort: true,
      swapCount,
      cells: a.map((v, idx) => ({
        value: idx === minIdx ? `${v} [min]` : `${v}`,
        state: idx < i ? 'done' : idx === minIdx ? 'active' : ''
      })),
      description: `Lượt ${i + 1}: Chọn tạm \`minIdx = ${i}\` (\`a[${i}] = ${a[i]}\`) để quét tìm phần tử nhỏ nhất trong \`[${i}..${n - 1}]\`.`
    });

    for (let j = i + 1; j < n; j++) {
      const isSmaller = a[j] < a[minIdx];
      steps.push({
        isSort: true,
        swapCount,
        cells: a.map((v, idx) => ({
          value: idx === minIdx ? `${v} [min]` : `${v}`,
          state: idx < i ? 'done' : idx === minIdx ? 'active' : idx === j ? 'compare' : ''
        })),
        description: `So sánh \`a[${j}] = ${a[j]}\` với \`a[minIdx] = ${a[minIdx]}\` -> ${
          isSmaller ? `\`${a[j]} < ${a[minIdx]}\`, cập nhật \`minIdx = ${j}\`.` : `không nhỏ hơn, giữ \`minIdx = ${minIdx}\`.`
        }`
      });
      if (isSmaller) minIdx = j;
    }

    if (minIdx !== i) {
      [a[i], a[minIdx]] = [a[minIdx], a[i]];
      swapCount++;
      steps.push({
        isSort: true,
        swapCount,
        cells: a.map((v, idx) => ({
          value: `${v}`,
          state: idx <= i ? 'done' : idx === minIdx ? 'active' : ''
        })),
        description: `**Đổi chỗ lần thứ ${swapCount}:** Hoán đổi \`a[${i}]\` và \`a[${minIdx}]\` -> đưa **${a[i]}** về đầu đoạn chưa sắp xếp.`
      });
    } else {
      steps.push({
        isSort: true,
        swapCount,
        cells: a.map((v, idx) => ({
          value: `${v}`,
          state: idx <= i ? 'done' : ''
        })),
        description: `\`minIdx == ${i}\`: Phần tử **${a[i]}** đã nhỏ nhất nên **không cần đổi chỗ** (tổng đổi chỗ vẫn là **${swapCount}**).`
      });
    }
  }

  steps.push({
    isSort: true,
    swapCount,
    cells: a.map(v => ({ value: `${v}`, state: 'done' })),
    description: `Hoàn tất **Selection Sort**: **[${a.join(', ')}]**. Tổng số lần đổi chỗ: **${swapCount}**.`
  });
  return steps;
}

// 2) INSERTION SORT (CÓ ĐẾM LẦN DỊCH / CHÈN)
function genInsertionSortSteps(inputArr) {
  const a = [...inputArr];
  const n = a.length;
  const steps = [];
  let shiftCount = 0;

  steps.push({
    isSort: true,
    swapCount: shiftCount,
    cells: a.map((v, idx) => ({ value: `${v}`, state: idx === 0 ? 'done' : '' })),
    description: `Mảng ban đầu: **[${a.join(', ')}]**. Coi phần tử đầu tiên \`a[0] = ${a[0]}\` đã có thứ tự.`
  });

  for (let i = 1; i < n; i++) {
    const key = a[i];
    let j = i - 1;

    steps.push({
      isSort: true,
      swapCount: shiftCount,
      cells: a.map((v, idx) => ({
        value: idx === i ? `${v} [key]` : `${v}`,
        state: idx === i ? 'active' : idx < i ? 'done' : ''
      })),
      description: `Lượt ${i}: Lấy phần tử cần chèn \`key = a[${i}] = ${key}\` để chèn vào đoạn đã sắp xếp \`[0..${i - 1}]\`.`
    });

    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      shiftCount++;
      steps.push({
        isSort: true,
        swapCount: shiftCount,
        cells: a.map((v, idx) => ({
          value: idx === j ? `[trống]` : `${v}`,
          state: idx === j + 1 ? 'compare' : idx <= i ? 'done' : ''
        })),
        description: `**Dịch chuyển lần thứ ${shiftCount}:** Vì \`${a[j + 1]} > ${key}\`, dời **${a[j + 1]}** sang phải 1 vị trí.`
      });
      j--;
    }

    a[j + 1] = key;
    steps.push({
      isSort: true,
      swapCount: shiftCount,
      cells: a.map((v, idx) => ({
        value: `${v}`,
        state: idx === j + 1 ? 'active' : idx <= i ? 'done' : ''
      })),
      description: `Chèn \`key = ${key}\` vào chỉ số \`${j + 1}\` -> đoạn \`[0..${i}]\` đã có thứ tự.`
    });
  }

  steps.push({
    isSort: true,
    swapCount: shiftCount,
    cells: a.map(v => ({ value: `${v}`, state: 'done' })),
    description: `Hoàn tất **Insertion Sort**: **[${a.join(', ')}]**. Tổng số lần dịch chuyển phần tử: **${shiftCount}**.`
  });
  return steps;
}

// 3) BUBBLE SORT (CÓ ĐẾM LẦN ĐỔI CHỖ)
function genBubbleSortSteps(inputArr) {
  const a = [...inputArr];
  const n = a.length;
  const steps = [];
  let swapCount = 0;

  steps.push({
    isSort: true,
    swapCount,
    cells: a.map(v => ({ value: `${v}`, state: '' })),
    description: `Mảng ban đầu gồm ${n} phần tử: **[${a.join(', ')}]**. Số lần đổi chỗ = **0**.`
  });

  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      const needSwap = a[j] > a[j + 1];
      steps.push({
        isSort: true,
        swapCount,
        cells: a.map((v, idx) => ({
          value: `${v}`,
          state: idx >= n - i ? 'done' : idx === j || idx === j + 1 ? 'compare' : ''
        })),
        description: `Lượt ${i + 1}: So sánh \`a[${j}] = ${a[j]}\` và \`a[${j + 1}] = ${a[j + 1]}\` -> ${
          needSwap ? `\`${a[j]} > ${a[j + 1]}\` nên chuẩn bị đổi chỗ.` : `đã đúng thứ tự, giữ nguyên.`
        }`
      });

      if (needSwap) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
        swapCount++;
        steps.push({
          isSort: true,
          swapCount,
          cells: a.map((v, idx) => ({
            value: `${v}`,
            state: idx >= n - i ? 'done' : idx === j || idx === j + 1 ? 'active' : ''
          })),
          description: `**Đổi chỗ lần thứ ${swapCount}:** Hoán đổi **${a[j + 1]}** và **${a[j]}** -> **[${a.join(', ')}]**.`
        });
      }
    }

    steps.push({
      isSort: true,
      swapCount,
      cells: a.map((v, idx) => ({
        value: `${v}`,
        state: idx >= n - 1 - i ? 'done' : ''
      })),
      description: `Kết thúc lượt ${i + 1}: Phần tử **${a[n - 1 - i]}** đã nổi về đúng vị trí cuối.`
    });

    if (!swapped) {
      steps.push({
        isSort: true,
        swapCount,
        cells: a.map(v => ({ value: `${v}`, state: 'done' })),
        description: `Không có lần đổi chỗ nào trong lượt ${i + 1} -> Dừng sớm! Tổng đổi chỗ: **${swapCount}**.`
      });
      return steps;
    }
  }

  steps.push({
    isSort: true,
    swapCount,
    cells: a.map(v => ({ value: `${v}`, state: 'done' })),
    description: `Hoàn tất **Bubble Sort**: **[${a.join(', ')}]**. Tổng số lần đổi chỗ: **${swapCount}**.`
  });
  return steps;
}

// 4) QUICK SORT LOMUTO (CÓ ĐẾM LẦN ĐỔI CHỖ)
function genQuickSortSteps(inputArr) {
  const a = [...inputArr];
  const steps = [];
  const fixed = new Set();
  let swapCount = 0;

  function snapshot(activeIdx = [], compareIdx = [], desc = '') {
    steps.push({
      isSort: true,
      swapCount,
      cells: a.map((v, idx) => ({
        value: `${v}`,
        state: fixed.has(idx) ? 'done' : activeIdx.includes(idx) ? 'active' : compareIdx.includes(idx) ? 'compare' : ''
      })),
      description: desc
    });
  }

  snapshot([], [], `Mảng ban đầu: **[${a.join(', ')}]**. Phân hoạch Lomuto lấy phần tử cuối đoạn làm \`pivot\`.`);

  function qs(l, r) {
    if (l > r) return;
    if (l === r) {
      fixed.add(l);
      snapshot([], [], `Đoạn chỉ có 1 phần tử \`a[${l}] = ${a[l]}\` -> cố định.`);
      return;
    }

    const pivot = a[r];
    let i = l - 1;
    snapshot([r], [], `Phân hoạch đoạn \`[${l}..${r}]\`: chọn \`pivot = a[${r}] = ${pivot}\`, \`i = ${i}\`.`);

    for (let j = l; j < r; j++) {
      if (a[j] <= pivot) {
        i++;
        if (i !== j) {
          [a[i], a[j]] = [a[j], a[i]];
          swapCount++;
          snapshot(
            [r],
            [j, i],
            `**Đổi chỗ lần thứ ${swapCount}:** Vì \`${a[i]} <= ${pivot}\`, tăng \`i = ${i}\` và đổi chỗ \`a[${i}]\` với \`a[${j}]\`.`
          );
        } else {
          snapshot([r], [j], `\`a[${j}] = ${a[j]} <= ${pivot}\`: tăng \`i = ${i}\` (trùng \`j\`, không cần đổi chỗ).`);
        }
      } else {
        snapshot([r], [j], `\`a[${j}] = ${a[j]} > ${pivot}\`: giữ nguyên bên phải.`);
      }
    }

    if (i + 1 !== r) {
      [a[i + 1], a[r]] = [a[r], a[i + 1]];
      swapCount++;
    }
    const pIdx = i + 1;
    fixed.add(pIdx);
    snapshot(
      [],
      [],
      `Đưa \`pivot = ${pivot}\` về vị trí chốt \`index = ${pIdx}\` (tổng đổi chỗ hiện tại: **${swapCount}**).`
    );

    qs(l, pIdx - 1);
    qs(pIdx + 1, r);
  }

  qs(0, a.length - 1);
  snapshot([], [], `Hoàn tất **Quick Sort**: **[${a.join(', ')}]**. Tổng số lần đổi chỗ: **${swapCount}**.`);
  return steps;
}

// 5) HEAP SORT (CÓ ĐẾM LẦN ĐỔI CHỖ - DỰ PHÒNG NẾU KHÔNG CÓ HeapSim)
function genHeapSortSteps(inputArr) {
  const a = [...inputArr];
  const n = a.length;
  const steps = [];
  let swapCount = 0;

  function snap(heapSize, activeIdx = [], compareIdx = [], desc = '') {
    steps.push({
      isSort: true,
      swapCount,
      cells: a.map((v, idx) => ({
        value: `${v}`,
        state:
          idx >= heapSize
            ? 'done'
            : activeIdx.includes(idx)
            ? 'active'
            : compareIdx.includes(idx)
            ? 'compare'
            : ''
      })),
      description: desc
    });
  }

  snap(n, [], [], `Mảng ban đầu: **[${a.join(', ')}]**. Giai đoạn 1: Xây dựng Max-Heap từ chỉ số \`${Math.floor(n / 2) - 1}\` về \`0\`.`);

  function heapify(heapSize, i) {
    let largest = i;
    const left = 2 * i + 1;
    const right = 2 * i + 2;

    if (left < heapSize && a[left] > a[largest]) largest = left;
    if (right < heapSize && a[right] > a[largest]) largest = right;

    if (largest !== i) {
      snap(heapSize, [i], [largest], `Vun đống tại nút \`${i}\` (\`${a[i]}\`): con \`${largest}\` (\`${a[largest]}\`) lớn hơn nên chuẩn bị đổi chỗ.`);
      [a[i], a[largest]] = [a[largest], a[i]];
      swapCount++;
      snap(heapSize, [largest], [i], `**Đổi chỗ lần thứ ${swapCount}:** Hoán đổi \`a[${i}]\` và \`a[${largest}]\` -> **[${a.join(', ')}]**.`);
      heapify(heapSize, largest);
    }
  }

  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    heapify(n, i);
  }

  snap(n, [0], [], `Đã dựng xong **Max-Heap**: **[${a.join(', ')}]** (phần tử lớn nhất **${a[0]}** nằm ở gốc).`);

  for (let end = n - 1; end > 0; end--) {
    [a[0], a[end]] = [a[end], a[0]];
    swapCount++;
    snap(
      end,
      [0],
      [],
      `**Đổi chỗ lần thứ ${swapCount}:** Đưa gốc Max-Heap **${a[end]}** về cuối heap (\`index = ${end}\`), thu nhỏ heap còn \`${end}\` phần tử.`
    );
    heapify(end, 0);
  }

  snap(0, [], [], `Hoàn tất **Heap Sort**: **[${a.join(', ')}]**. Tổng số lần đổi chỗ: **${swapCount}**.`);
  return steps;
}

function renderSimStep() {
  const counterEl = document.getElementById('sim-step-counter');
  const swapEl = document.getElementById('sim-swap-counter');
  const visualEl = document.getElementById('sim-visual');
  const descEl = document.getElementById('sim-step-desc');

  if (!generatedSteps.length) {
    counterEl.textContent = 'Bước 0 / 0';
    if (swapEl) swapEl.classList.add('hidden');
    visualEl.innerHTML = '<span class="subtitle">Chưa có kịch bản bước chạy.</span>';
    descEl.textContent = '';
    return;
  }

  simStepIndex = Math.max(0, Math.min(simStepIndex, generatedSteps.length - 1));
  const step = generatedSteps[simStepIndex];

  counterEl.textContent = `Bước ${simStepIndex + 1} / ${generatedSteps.length}`;

  if (swapEl) {
    if (step.isSort) {
      swapEl.classList.remove('hidden');
      swapEl.textContent = step.cmpCount !== undefined
        ? `So sánh: ${step.cmpCount} • Đổi chỗ: ${step.swapCount || 0}`
        : `Lượt: ${step.swapCount || 0}`;
    } else {
      swapEl.classList.add('hidden');
    }
  }

  if (step.type === 'tree' && window.TreeSim) {
    window.TreeSim.render(visualEl, step);
  } else if (step.type === 'graph' && window.GraphSim) {
    window.GraphSim.render(visualEl, step);
  } else if (step.type === 'heap' && window.HeapSim) {
    window.HeapSim.render(visualEl, step);
  } else {
    visualEl.innerHTML = '';
    (step.cells || []).forEach(c => {
      const cell = document.createElement('div');
      cell.className = 'sim-cell';
      if (c.state) cell.classList.add(c.state);
      cell.textContent = c.value;
      visualEl.appendChild(cell);
    });
  }

  descEl.innerHTML = formatText(step.description || '');
  document.getElementById('btn-sim-prev').disabled = simStepIndex === 0;
  document.getElementById('btn-sim-next').disabled = simStepIndex === generatedSteps.length - 1;
}

function stopSimAutoPlay() {
  clearInterval(simPlayInterval);
  simPlayInterval = null;
  const btnPlay = document.getElementById('btn-sim-play');
  if (btnPlay) btnPlay.textContent = 'Chạy';
}

function toggleSimAutoPlay() {
  if (!generatedSteps.length) return;

  if (simPlayInterval) {
    stopSimAutoPlay();
    return;
  }

  const btnPlay = document.getElementById('btn-sim-play');
  btnPlay.textContent = 'Tạm dừng';

  if (simStepIndex >= generatedSteps.length - 1) {
    simStepIndex = 0;
    renderSimStep();
  }

  simPlayInterval = setInterval(() => {
    if (simStepIndex < generatedSteps.length - 1) {
      simStepIndex++;
      renderSimStep();
    } else {
      stopSimAutoPlay();
    }
  }, 1250);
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

  document.getElementById('question-counter').textContent = `Câu ${currentIndex + 1} / ${questions.length}`;

  const btnFlag = document.getElementById('btn-flag');
  btnFlag.classList.toggle('flagged', flaggedQuestions.has(currentIndex));

  const qTextEl = document.getElementById('question-text');
  qTextEl.innerHTML = formatText(q.question);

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
    } else if (userAns === idx) {
      btn.classList.add('selected');
    }

    btn.addEventListener('click', () => selectOption(idx));
    optionsEl.appendChild(btn);
  });

  const expBox = document.getElementById('explanation-box');
  const expText = document.getElementById('explanation-text');
  if (showResultNow && q.explanation) {
    expText.innerHTML = formatText(q.explanation);
    expBox.classList.remove('hidden');
  } else {
    expBox.classList.add('hidden');
  }

  document.getElementById('btn-prev').disabled = currentIndex === 0;
  document.getElementById('btn-next').disabled = currentIndex === questions.length - 1;

  const btnSubmit = document.getElementById('btn-submit');
  if (isReviewMode) {
    btnSubmit.textContent = 'Xem lại điểm';
  } else {
    btnSubmit.textContent = 'Kết thúc';
  }
  btnSubmit.classList.remove('hidden');

  renderMath(document.querySelector('.quiz-main'));
  renderPalette();
}

function selectOption(idx) {
  if (isReviewMode) return;
  if (quizMode === 'chill' && userAnswers[currentIndex] !== null) return;

  userAnswers[currentIndex] = idx;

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

  // Mẫu xoay nhanh cho cây AVL
  const AVL_PRESETS = {
    LL: '30, 20, 10',
    RR: '10, 20, 30',
    LR: '30, 10, 20',
    RL: '10, 30, 20'
  };

  document.querySelectorAll('.sim-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-avl-preset');
      if (!AVL_PRESETS[type]) return;
      document.getElementById('sim-custom-input').value = AVL_PRESETS[type];
      stopSimAutoPlay();
      buildDynamicSteps();
    });
  });

  // Chọn cách dựng Heap (Sift-down / Sift-up)
  document.querySelectorAll('.sim-heap-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-heap-mode');
      if (mode !== 'down' && mode !== 'up') return;
      heapBuildMode = mode;
      document.querySelectorAll('.sim-heap-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      stopSimAutoPlay();
      buildDynamicSteps();
    });
  });

  // Điều khiển sổ tay mô phỏng động
  document.getElementById('btn-sim-random').addEventListener('click', randomizeTopicInputs);

  document.getElementById('sim-random-mode')?.addEventListener('change', () => {
    randomizeTopicInputs();
  });

  const simCustomInput = document.getElementById('sim-custom-input');
  const simTargetInput = document.getElementById('sim-target-input');

  [simCustomInput, simTargetInput].forEach(inputEl => {
    inputEl.addEventListener('input', () => {
      stopSimAutoPlay();
      buildDynamicSteps(false);
    });

    inputEl.addEventListener('change', () => {
      stopSimAutoPlay();
      buildDynamicSteps(true);
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        stopSimAutoPlay();
        buildDynamicSteps(true);
      }
    });
  });

  document.getElementById('btn-sim-prev').addEventListener('click', () => {
    stopSimAutoPlay();
    if (simStepIndex > 0) {
      simStepIndex--;
      renderSimStep();
    }
  });

  document.getElementById('btn-sim-next').addEventListener('click', () => {
    stopSimAutoPlay();
    if (simStepIndex < generatedSteps.length - 1) {
      simStepIndex++;
      renderSimStep();
    }
  });

  document.getElementById('btn-sim-play').addEventListener('click', toggleSimAutoPlay);
  document.getElementById('btn-sim-reset').addEventListener('click', () => {
    stopSimAutoPlay();
    buildDynamicSteps(true);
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

    if (/^[1-9]$/.test(e.key)) {
      const optIdx = Number(e.key) - 1;
      if (optIdx < q.options.length) {
        e.preventDefault();
        selectOption(optIdx);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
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