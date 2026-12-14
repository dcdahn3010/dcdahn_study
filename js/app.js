// ===== TRẠNG THÁI ỨNG DỤNG =====
let subjects = [];
let currentSubject = null;
let questions = [];
let currentIndex = 0;
let userAnswers = [];
let stagedAnswers = [];
let flaggedQuestions = new Set();
let quizMode = 'chill'; // 'chill' | 'exam' | 'handbook'
let isReviewMode = false;

// Trạng thái Sổ tay & Chạy mô tả thuật toán động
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
    alert('Chưa có dữ liệu trong data/dsa/handbook.json');
    return;
  }

  currentTopicIndex = Math.max(0, Math.min(startIdx, topics.length - 1));
  stopSimAutoPlay();

  document.getElementById('handbook-title').textContent = `Sổ tay ${currentSubject ? currentSubject.name : 'DSA'}`;
  document.getElementById('handbook-subtitle').textContent =
    'Tóm tắt trọng tâm, độ phức tạp và chạy mô phỏng từng bước với dữ liệu tùy chỉnh';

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
  document.getElementById('topic-complexity').textContent = topic.complexity || '';
  document.getElementById('topic-summary').textContent = topic.summary || '';

  const pointsEl = document.getElementById('topic-key-points');
  pointsEl.innerHTML = '';
  (topic.keyPoints || []).forEach(pt => {
    const li = document.createElement('li');
    li.innerHTML = formatText(pt);
    pointsEl.appendChild(li);
  });

  const mainInput = document.getElementById('sim-custom-input');
  const targetInput = document.getElementById('sim-target-input');
  targetInput.classList.add('hidden');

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
      case 'bubble-sort':
        mainInput.placeholder = 'Mảng cần sắp xếp (VD: 6, 2, 8, 4, 1)';
        mainInput.value = '6, 2, 8, 4, 1';
        break;
      case 'quick-sort':
        mainInput.placeholder = 'Mảng cần phân hoạch (VD: 10, 80, 30, 90, 40, 50)';
        mainInput.value = '10, 80, 30, 90, 40, 50';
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

function randomizeTopicInputs() {
  const topic = handbookTopics[currentTopicIndex];
  if (!topic) return;
  const mainInput = document.getElementById('sim-custom-input');
  const targetInput = document.getElementById('sim-target-input');

  const randArr = (len, min = 1, max = 50) => {
    const set = new Set();
    while (set.size < len) {
      set.add(Math.floor(Math.random() * (max - min + 1)) + min);
    }
    return [...set];
  };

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
    mainInput.value = randArr(5, 5, 60).join(', ');
  } else {
    mainInput.value = randArr(5, 1, 40).join(', ');
  }

  stopSimAutoPlay();
  buildDynamicSteps();
}

function parseNumberList(raw, fallback) {
  const nums = raw
    .split(/[\s,;]+/)
    .map(s => Number(s.trim()))
    .filter(n => !Number.isNaN(n));
  return nums.length > 0 ? nums.slice(0, 9) : fallback;
}

function buildDynamicSteps() {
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
      document.getElementById('sim-custom-input').value = arr.join(', ');
      const target = Number(rawTarget.trim());
      generatedSteps = genBinarySearchSteps(arr, Number.isNaN(target) ? arr[Math.floor(arr.length / 2)] : target);
      break;
    }
    case 'bubble-sort':
      generatedSteps = genBubbleSortSteps(parseNumberList(rawInput, [6, 2, 8, 4, 1]));
      break;
    case 'quick-sort':
      generatedSteps = genQuickSortSteps(parseNumberList(rawInput, [10, 80, 30, 90, 40, 50]));
      break;
    case 'bst':
      generatedSteps = genBstSteps(parseNumberList(rawInput, [20, 10, 30, 25, 5, 35]));
      break;
    case 'avl':
      generatedSteps = genAvlSteps(parseNumberList(rawInput, [30, 20, 10, 25, 28]));
      break;
    case 'dfs': {
      const start = Math.max(0, Math.min(5, Number(rawInput.trim()) || 0));
      generatedSteps = genDfsSteps(start);
      break;
    }
    case 'bfs': {
      const start = Math.max(0, Math.min(5, Number(rawInput.trim()) || 0));
      generatedSteps = genBfsSteps(start);
      break;
    }
    default:
      generatedSteps = [];
  }

  simStepIndex = 0;
  renderSimStep();
}

// --- CÁC HÀM SINH TỪNG BƯỚC THUẬT TOÁN ---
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

function genBubbleSortSteps(inputArr) {
  const a = [...inputArr];
  const n = a.length;
  const steps = [];

  steps.push({
    cells: a.map(v => ({ value: `${v}`, state: '' })),
    description: `Mảng ban đầu gồm ${n} phần tử: **[${a.join(', ')}]**.`
  });

  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      const needSwap = a[j] > a[j + 1];
      steps.push({
        cells: a.map((v, idx) => ({
          value: `${v}`,
          state: idx >= n - i ? 'done' : idx === j || idx === j + 1 ? 'compare' : ''
        })),
        description: `Lượt ${i + 1}: So sánh \`a[${j}] = ${a[j]}\` và \`a[${j + 1}] = ${a[j + 1]}\` -> ${
          needSwap ? `\`${a[j]} > ${a[j + 1]}\` nên **đổi chỗ**.` : `đã đúng thứ tự, **giữ nguyên**.`
        }`
      });

      if (needSwap) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
        steps.push({
          cells: a.map((v, idx) => ({
            value: `${v}`,
            state: idx >= n - i ? 'done' : idx === j || idx === j + 1 ? 'active' : ''
          })),
          description: `Sau khi đổi chỗ: **[${a.join(', ')}]**.`
        });
      }
    }

    steps.push({
      cells: a.map((v, idx) => ({
        value: `${v}`,
        state: idx >= n - 1 - i ? 'done' : ''
      })),
      description: `Kết thúc lượt ${i + 1}: Phần tử **${a[n - 1 - i]}** đã cố định ở cuối.`
    });

    if (!swapped) {
      steps.push({
        cells: a.map(v => ({ value: `${v}`, state: 'done' })),
        description: `Không có phép đổi chỗ nào trong lượt ${i + 1} -> Mảng đã sắp xếp xong sớm!`
      });
      return steps;
    }
  }

  steps.push({
    cells: a.map(v => ({ value: `${v}`, state: 'done' })),
    description: `Hoàn tất Bubble Sort: **[${a.join(', ')}]**.`
  });
  return steps;
}

function genQuickSortSteps(inputArr) {
  const a = [...inputArr];
  const steps = [];
  const fixed = new Set();

  function snapshot(activeIdx = [], compareIdx = [], desc = '') {
    steps.push({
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
        snapshot([r], [j, i], `\`a[${j}] = ${a[j]} <= ${pivot}\`: tăng \`i = ${i}\` và đổi chỗ \`a[${i}]\` với \`a[${j}]\`.`);
        [a[i], a[j]] = [a[j], a[i]];
      } else {
        snapshot([r], [j], `\`a[${j}] = ${a[j]} > ${pivot}\`: giữ nguyên bên phải.`);
      }
    }

    [a[i + 1], a[r]] = [a[r], a[i + 1]];
    const pIdx = i + 1;
    fixed.add(pIdx);
    snapshot([], [], `Đưa \`pivot = ${pivot}\` về vị trí chốt \`index = ${pIdx}\` (trái <= ${pivot}, phải > ${pivot}).`);

    qs(l, pIdx - 1);
    qs(pIdx + 1, r);
  }

  qs(0, a.length - 1);
  snapshot([], [], `Hoàn tất Quick Sort: **[${a.join(', ')}]**.`);
  return steps;
}

function genBstSteps(keys) {
  const steps = [];
  let root = null;

  function preorderList(node, out = []) {
    if (!node) return out;
    out.push({
      value: `${node.val}${node.tag || ''}`,
      state: node.state || ''
    });
    preorderList(node.left, out);
    preorderList(node.right, out);
    return out;
  }

  function clearMarks(node) {
    if (!node) return;
    node.state = '';
    node.tag = '';
    clearMarks(node.left);
    clearMarks(node.right);
  }

  keys.forEach(k => {
    clearMarks(root);
    if (!root) {
      root = { val: k, left: null, right: null, state: 'done', tag: ' (root)' };
      steps.push({
        cells: preorderList(root),
        description: `Cây rỗng -> chèn **${k}** làm nút gốc (\`root\`).`
      });
      return;
    }

    let cur = root;
    const path = [];
    while (true) {
      cur.state = 'compare';
      if (k === cur.val) {
        steps.push({
          cells: preorderList(root),
          description: `Khóa **${k}** đã tồn tại trên cây -> bỏ qua (BST không chứa khóa trùng).`
        });
        break;
      }
      if (k < cur.val) {
        path.push(`${k} < ${cur.val} (trái)`);
        if (!cur.left) {
          cur.left = { val: k, left: null, right: null, state: 'done', tag: ` (L của ${cur.val})` };
          steps.push({
            cells: preorderList(root),
            description: `Chèn **${k}**: đi theo ${path.join(' -> ')} và gắn làm **con trái của ${cur.val}**.`
          });
          break;
        }
        cur = cur.left;
      } else {
        path.push(`${k} > ${cur.val} (phải)`);
        if (!cur.right) {
          cur.right = { val: k, left: null, right: null, state: 'done', tag: ` (R của ${cur.val})` };
          steps.push({
            cells: preorderList(root),
            description: `Chèn **${k}**: đi theo ${path.join(' -> ')} và gắn làm **con phải của ${cur.val}**.`
          });
          break;
        }
        cur = cur.right;
      }
    }
  });

  clearMarks(root);
  const inorder = [];
  (function walk(n) {
    if (!n) return;
    walk(n.left);
    inorder.push(n.val);
    walk(n.right);
  })(root);

  steps.push({
    cells: inorder.map(v => ({ value: `${v}`, state: 'done' })),
    description: `Duyệt trung tố (\`In-order\`) cây BST thu được dãy tăng dần: **[${inorder.join(', ')}]**.`
  });

  return steps;
}

function genAvlSteps(keys) {
  const steps = [];
  let root = null;

  const h = n => (n ? n.height : 0);
  const bf = n => (n ? h(n.left) - h(n.right) : 0);
  const upd = n => {
    if (n) n.height = 1 + Math.max(h(n.left), h(n.right));
  };

  function serialize(node, out = []) {
    if (!node) return out;
    const b = bf(node);
    out.push({
      value: `${node.val} (BF=${b >= 0 ? '+' + b : b})`,
      state: Math.abs(b) > 1 ? 'compare' : node.highlight ? 'done' : 'active'
    });
    serialize(node.left, out);
    serialize(node.right, out);
    return out;
  }

  function clearHighlight(node) {
    if (!node) return;
    node.highlight = false;
    clearHighlight(node.left);
    clearHighlight(node.right);
  }

  function rotRight(y) {
    const x = y.left;
    const t2 = x.right;
    x.right = y;
    y.left = t2;
    upd(y);
    upd(x);
    return x;
  }

  function rotLeft(x) {
    const y = x.right;
    const t2 = y.left;
    y.left = x;
    x.right = t2;
    upd(x);
    upd(y);
    return y;
  }

  function insert(node, key) {
    if (!node) return { val: key, left: null, right: null, height: 1, highlight: true };
    if (key < node.val) node.left = insert(node.left, key);
    else if (key > node.val) node.right = insert(node.right, key);
    else return node;

    upd(node);
    const balance = bf(node);

    if (balance > 1 && key < node.left.val) {
      steps.push({
        cells: serialize(root),
        description: `Sau khi chèn **${key}**, nút **${node.val}** lệch trái \`LL (BF = +2)\` -> thực hiện **xoay phải** quanh **${node.val}**.`
      });
      return rotRight(node);
    }
    if (balance < -1 && key > node.right.val) {
      steps.push({
        cells: serialize(root),
        description: `Sau khi chèn **${key}**, nút **${node.val}** lệch phải \`RR (BF = -2)\` -> thực hiện **xoay trái** quanh **${node.val}**.`
      });
      return rotLeft(node);
    }
    if (balance > 1 && key > node.left.val) {
      steps.push({
        cells: serialize(root),
        description: `Sau khi chèn **${key}**, nút **${node.val}** lệch \`LR (BF = +2)\` -> **xoay trái** con trái **${node.left.val}** rồi **xoay phải** quanh **${node.val}**.`
      });
      node.left = rotLeft(node.left);
      return rotRight(node);
    }
    if (balance < -1 && key < node.right.val) {
      steps.push({
        cells: serialize(root),
        description: `Sau khi chèn **${key}**, nút **${node.val}** lệch \`RL (BF = -2)\` -> **xoay phải** con phải **${node.right.val}** rồi **xoay trái** quanh **${node.val}**.`
      });
      node.right = rotRight(node.right);
      return rotLeft(node);
    }

    return node;
  }

  keys.forEach(k => {
    clearHighlight(root);
    root = insert(root, k);
    steps.push({
      cells: serialize(root),
      description: `Cây AVL sau khi chèn **${k}** (mọi nút đều có \`|BF| <= 1\`).`
    });
  });

  return steps;
}

const SAMPLE_GRAPH = {
  0: [1, 2],
  1: [0, 3, 4],
  2: [0, 4],
  3: [1, 5],
  4: [1, 2, 5],
  5: [3, 4]
};

function genBfsSteps(start) {
  const steps = [];
  const visited = new Set([start]);
  const q = [start];
  const order = [];

  steps.push({
    cells: [
      { value: `Queue: [${q.join(', ')}]`, state: 'active' },
      { value: `Visited: {${start}}`, state: 'done' }
    ],
    description: `Đồ thị mẫu (đỉnh \`0..5\`). Bắt đầu **BFS** từ đỉnh **${start}**: đưa **${start}** vào \`Queue\` và đánh dấu \`visited\`.`
  });

  while (q.length > 0) {
    const u = q.shift();
    order.push(u);
    const newlyAdded = [];
    for (const v of SAMPLE_GRAPH[u] || []) {
      if (!visited.has(v)) {
        visited.add(v);
        q.push(v);
        newlyAdded.push(v);
      }
    }

    steps.push({
      cells: [
        { value: `Đang xét: ${u}`, state: 'compare' },
        { value: `Queue: [${q.join(', ') || 'rỗng'}]`, state: 'active' },
        { value: `Thứ tự: ${order.join(' -> ')}`, state: 'done' }
      ],
      description: `Lấy đỉnh **${u}** khỏi \`Queue\`. ${
        newlyAdded.length
          ? `Đẩy các đỉnh kề chưa thăm **[${newlyAdded.join(', ')}]** vào \`Queue\`.`
          : `Không còn đỉnh kề nào chưa thăm từ **${u}**.`
      }`
    });
  }

  return steps;
}

function genDfsSteps(start) {
  const steps = [];
  const visited = new Set();
  const order = [];

  steps.push({
    cells: [{ value: `Xuất phát: ${start}`, state: 'active' }],
    description: `Đồ thị mẫu (đỉnh \`0..5\`). Bắt đầu **DFS** đệ quy từ đỉnh **${start}**.`
  });

  function dfs(u, depth) {
    visited.add(u);
    order.push(u);
    steps.push({
      cells: [
        { value: `Thăm: ${u} (tầng ${depth})`, state: 'active' },
        { value: `Thứ tự: ${order.join(' -> ')}`, state: 'done' }
      ],
      description: `Thăm đỉnh **${u}**, đánh dấu \`visited[${u}] = true\` và kiểm tra các đỉnh kề **[${(SAMPLE_GRAPH[u] || []).join(', ')}]**.`
    });

    for (const v of SAMPLE_GRAPH[u] || []) {
      if (!visited.has(v)) {
        dfs(v, depth + 1);
        steps.push({
          cells: [
            { value: `Quay lui về: ${u}`, state: 'compare' },
            { value: `Thứ tự: ${order.join(' -> ')}`, state: 'done' }
          ],
          description: `Quay lui (\`backtrack\`) từ nhánh con trở về đỉnh **${u}** để xét các nhánh kề còn lại.`
        });
      }
    }
  }

  dfs(start, 0);
  return steps;
}

function renderSimStep() {
  const counterEl = document.getElementById('sim-step-counter');
  const visualEl = document.getElementById('sim-visual');
  const descEl = document.getElementById('sim-step-desc');

  if (!generatedSteps.length) {
    counterEl.textContent = 'Bước 0 / 0';
    visualEl.innerHTML = '<span class="subtitle">Chưa có kịch bản bước chạy.</span>';
    descEl.textContent = '';
    return;
  }

  simStepIndex = Math.max(0, Math.min(simStepIndex, generatedSteps.length - 1));
  const step = generatedSteps[simStepIndex];

  counterEl.textContent = `Bước ${simStepIndex + 1} / ${generatedSteps.length}`;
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
  }, 1150);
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
    } else if (quizMode === 'chill') {
      if (stagedAns === idx) btn.classList.add('selected');
    } else if (userAns === idx) {
      btn.classList.add('selected');
    }

    btn.addEventListener('click', () => handleOptionClick(idx));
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

  // Điều khiển sổ tay mô phỏng động
  document.getElementById('btn-sim-apply').addEventListener('click', () => {
    stopSimAutoPlay();
    buildDynamicSteps();
  });

  document.getElementById('btn-sim-random').addEventListener('click', randomizeTopicInputs);

  document.getElementById('sim-custom-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      stopSimAutoPlay();
      buildDynamicSteps();
    }
  });

  document.getElementById('sim-target-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      stopSimAutoPlay();
      buildDynamicSteps();
    }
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

    if (/^[1-9]$/.test(e.key)) {
      const optIdx = Number(e.key) - 1;
      if (optIdx < q.options.length) {
        e.preventDefault();
        handleOptionClick(optIdx);
      }
      return;
    }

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