// Bộ mô phỏng trực quan bằng SVG cho Cây (BST, AVL, Heap) và Đồ thị (BFS, DFS, Dijkstra, Kruskal)
(function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  let uid = 1;

  class TreeNode {
    constructor(val, id = null) {
      this.id = id !== null ? id : uid++;
      this.val = val;
      this.left = null;
      this.right = null;
      this.height = 1;
    }
  }

  function h(n) {
    return n ? n.height : 0;
  }

  function bf(n) {
    return n ? h(n.left) - h(n.right) : 0;
  }

  function upd(n) {
    if (n) n.height = 1 + Math.max(h(n.left), h(n.right));
  }

  function cloneTree(n) {
    if (!n) return null;
    const c = new TreeNode(n.val, n.id);
    c.height = n.height;
    c.left = cloneTree(n.left);
    c.right = cloneTree(n.right);
    return c;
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

  // ===== 1. SƠ ĐỒ CÂY BST =====
  function buildBstSequenceSteps(keys) {
    let root = null;
    const steps = [];

    const snap = (desc, opts = {}) => {
      steps.push({
        type: 'tree',
        treeMode: 'bst',
        tree: cloneTree(root),
        comparingIds: opts.comparingIds || [],
        successIds: opts.successIds || [],
        unbalancedIds: [],
        rotationInfo: null,
        description: desc
      });
    };

    snap(`Khởi tạo cây **BST** rỗng. Chuẩn bị chèn lần lượt các khóa **[${keys.join(', ')}]**.`);

    keys.forEach(k => {
      if (!root) {
        root = new TreeNode(k);
        snap(`Cây rỗng -> đặt **${k}** làm nút gốc (\`root\`).`, { successIds: [root.id] });
        return;
      }

      let cur = root;
      while (cur) {
        if (k === cur.val) {
          snap(`Khóa **${k}** đã tồn tại tại nút **${cur.val}** -> bỏ qua (BST không chèn trùng).`, {
            comparingIds: [cur.id]
          });
          return;
        }
        if (k < cur.val) {
          snap(`So sánh \`${k} < ${cur.val}\` -> đi sang nhánh **trái** của **${cur.val}**.`, {
            comparingIds: [cur.id]
          });
          if (!cur.left) {
            cur.left = new TreeNode(k);
            snap(`Gắn **${k}** làm **con trái** của **${cur.val}**.`, { successIds: [cur.left.id] });
            return;
          }
          cur = cur.left;
        } else {
          snap(`So sánh \`${k} > ${cur.val}\` -> đi sang nhánh **phải** của **${cur.val}**.`, {
            comparingIds: [cur.id]
          });
          if (!cur.right) {
            cur.right = new TreeNode(k);
            snap(`Gắn **${k}** làm **con phải** của **${cur.val}**.`, { successIds: [cur.right.id] });
            return;
          }
          cur = cur.right;
        }
      }
    });

    const inorder = [];
    (function walk(n) {
      if (!n) return;
      walk(n.left);
      inorder.push(n.val);
      walk(n.right);
    })(root);

    snap(`Hoàn tất cây **BST**. Duyệt trung tố (\`In-order\`: Trái -> Gốc -> Phải) cho dãy tăng dần: **[${inorder.join(', ')}]**.`);
    return steps;
  }

  // ===== 2. SƠ ĐỒ CÂY AVL =====
  function buildAvlSequenceSteps(keys) {
    let root = null;
    const steps = [];

    const snap = (desc, opts = {}) => {
      steps.push({
        type: 'tree',
        treeMode: 'avl',
        tree: cloneTree(root),
        comparingIds: opts.comparingIds || [],
        successIds: opts.successIds || [],
        unbalancedIds: opts.unbalancedIds || [],
        rotationInfo: opts.rotationInfo || null,
        description: desc
      });
    };

    snap(`Khởi tạo cây **AVL** rỗng. Chuẩn bị chèn lần lượt **[${keys.join(', ')}]**.`);

    function insertStep(node, key, setOnParent) {
      if (!node) {
        const created = new TreeNode(key);
        setOnParent(created);
        snap(`Chèn nút mới **${key}** (\`h = 1, BF = 0\`).`, { successIds: [created.id] });
        return created;
      }

      if (key < node.val) {
        snap(`So sánh \`${key} < ${node.val}\` -> đi sang nhánh **trái** của **${node.val}**.`, {
          comparingIds: [node.id]
        });
        insertStep(node.left, key, n => { node.left = n; });
      } else if (key > node.val) {
        snap(`So sánh \`${key} > ${node.val}\` -> đi sang nhánh **phải** của **${node.val}**.`, {
          comparingIds: [node.id]
        });
        insertStep(node.right, key, n => { node.right = n; });
      } else {
        snap(`Giá trị **${key}** đã có trên cây AVL -> bỏ qua.`, { comparingIds: [node.id] });
        return node;
      }

      upd(node);
      const balance = bf(node);
      const bfLabel = balance > 0 ? `+${balance}` : `${balance}`;

      if (Math.abs(balance) <= 1) {
        snap(`Cập nhật nút **${node.val}**: \`h = ${node.height}, BF = ${bfLabel}\` (đã cân bằng).`, {
          comparingIds: [node.id]
        });
        return node;
      }

      snap(`Mất cân bằng tại nút **${node.val}** (\`BF = ${bfLabel}\`)! Đang xác định phép xoay...`, {
        unbalancedIds: [node.id]
      });

      if (balance > 1 && bf(node.left) >= 0) {
        snap(
          `Trường hợp **LL** tại **${node.val}** (\`BF = ${bfLabel}, BF(trái) >= 0\`) -> **Xoay phải** quanh **${node.val}**.`,
          {
            unbalancedIds: [node.id, node.left.id],
            rotationInfo: { pivotId: node.id, direction: 'RIGHT', label: 'Xoay Phải (LL)' }
          }
        );
        const nr = rotRight(node);
        setOnParent(nr);
        snap(`Hoàn tất **Xoay phải (LL)**: **${nr.val}** trở thành gốc nhánh mới.`, { successIds: [nr.id] });
        return nr;
      }

      if (balance < -1 && bf(node.right) <= 0) {
        snap(
          `Trường hợp **RR** tại **${node.val}** (\`BF = ${bfLabel}, BF(phải) <= 0\`) -> **Xoay trái** quanh **${node.val}**.`,
          {
            unbalancedIds: [node.id, node.right.id],
            rotationInfo: { pivotId: node.id, direction: 'LEFT', label: 'Xoay Trái (RR)' }
          }
        );
        const nr = rotLeft(node);
        setOnParent(nr);
        snap(`Hoàn tất **Xoay trái (RR)**: **${nr.val}** trở thành gốc nhánh mới.`, { successIds: [nr.id] });
        return nr;
      }

      if (balance > 1 && bf(node.left) < 0) {
        const leftChild = node.left;
        snap(
          `Trường hợp **LR** (bước 1/2): **Xoay trái** con trái **${leftChild.val}** trước khi xoay phải **${node.val}**.`,
          {
            unbalancedIds: [node.id, leftChild.id],
            rotationInfo: { pivotId: leftChild.id, direction: 'LEFT', label: 'LR: Xoay Trái' }
          }
        );
        node.left = rotLeft(node.left);
        snap(`Trường hợp **LR** (bước 2/2): **Xoay phải** quanh nút **${node.val}**.`, {
          unbalancedIds: [node.id],
          rotationInfo: { pivotId: node.id, direction: 'RIGHT', label: 'LR: Xoay Phải' }
        });
        const nr = rotRight(node);
        setOnParent(nr);
        snap(`Hoàn tất xoay kép **LR**: **${nr.val}** làm gốc nhánh cân bằng.`, { successIds: [nr.id] });
        return nr;
      }

      const rightChild = node.right;
      snap(
        `Trường hợp **RL** (bước 1/2): **Xoay phải** con phải **${rightChild.val}** trước khi xoay trái **${node.val}**.`,
        {
          unbalancedIds: [node.id, rightChild.id],
          rotationInfo: { pivotId: rightChild.id, direction: 'RIGHT', label: 'RL: Xoay Phải' }
        }
      );
      node.right = rotRight(node.right);
      snap(`Trường hợp **RL** (bước 2/2): **Xoay trái** quanh nút **${node.val}**.`, {
        unbalancedIds: [node.id],
        rotationInfo: { pivotId: node.id, direction: 'LEFT', label: 'RL: Xoay Trái' }
      });
      const nr = rotLeft(node);
      setOnParent(nr);
      snap(`Hoàn tất xoay kép **RL**: **${nr.val}** làm gốc nhánh cân bằng.`, { successIds: [nr.id] });
      return nr;
    }

    keys.forEach(k => {
      root = insertStep(root, k, n => { root = n; });
    });

    return steps;
  }

  function computeLayout(root) {
    const nodes = [];
    const edges = [];
    if (!root) return { nodes, edges, posMap: new Map(), viewBox: '0 0 680 300' };

    let idx = 0;
    let maxDepth = 0;
    (function walk(n, depth, parentId) {
      if (!n) return;
      if (depth > maxDepth) maxDepth = depth;
      walk(n.left, depth + 1, n.id);
      nodes.push({
        id: n.id,
        val: n.val,
        height: n.height,
        bf: bf(n),
        order: idx++,
        depth,
        parentId
      });
      walk(n.right, depth + 1, n.id);
    })(root, 0, null);

    const spacingX = 68;
    const spacingY = 76;
    const padX = 56;
    const padTop = 58;
    const totalW = Math.max(1, nodes.length - 1) * spacingX;
    const w = Math.max(580, totalW + padX * 2);
    const hPx = Math.max(290, maxDepth * spacingY + padTop + 52);
    const offsetX = (w - totalW) / 2;

    const posMap = new Map();
    nodes.forEach(n => {
      n.x = offsetX + n.order * spacingX;
      n.y = padTop + n.depth * spacingY;
      posMap.set(n.id, n);
    });

    nodes.forEach(n => {
      if (n.parentId !== null && posMap.has(n.parentId)) {
        const p = posMap.get(n.parentId);
        edges.push({ x1: p.x, y1: p.y, x2: n.x, y2: n.y, fromId: p.id, toId: n.id });
      }
    });

    return { nodes, edges, posMap, viewBox: `0 0 ${w} ${hPx}` };
  }

  function renderTreeSvgToContainer(container, step) {
    container.innerHTML = '';
    const isAvl = step.treeMode === 'avl';
    const { nodes, edges, posMap, viewBox } = computeLayout(step.tree);

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('class', 'sim-tree-svg');

    if (isAvl) {
      const defs = document.createElementNS(SVG_NS, 'defs');
      const marker = document.createElementNS(SVG_NS, 'marker');
      marker.setAttribute('id', 'avlArrowHead');
      marker.setAttribute('markerWidth', '7');
      marker.setAttribute('markerHeight', '7');
      marker.setAttribute('refX', '5');
      marker.setAttribute('refY', '3.5');
      marker.setAttribute('orient', 'auto');
      const arrowPath = document.createElementNS(SVG_NS, 'path');
      arrowPath.setAttribute('d', 'M0,1 L6,3.5 L0,6 Z');
      arrowPath.setAttribute('fill', '#dc2626');
      marker.appendChild(arrowPath);
      defs.appendChild(marker);
      svg.appendChild(defs);
    }

    const unbalSet = new Set(step.unbalancedIds || []);
    const succSet = new Set(step.successIds || []);
    const cmpSet = new Set(step.comparingIds || []);

    edges.forEach(e => {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', e.x1);
      line.setAttribute('y1', e.y1);
      line.setAttribute('x2', e.x2);
      line.setAttribute('y2', e.y2);
      const hot = isAvl && (unbalSet.has(e.fromId) || unbalSet.has(e.toId));
      line.setAttribute('stroke', hot ? '#ef4444' : '#94a3b8');
      line.setAttribute('stroke-width', hot ? '2.6' : '2');
      svg.appendChild(line);
    });

    nodes.forEach(n => {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('transform', `translate(${n.x}, ${n.y})`);

      const isBad = isAvl && (Math.abs(n.bf) > 1 || unbalSet.has(n.id));
      const isGood = succSet.has(n.id);
      const isCmp = cmpSet.has(n.id);

      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('r', '21');
      circle.setAttribute('stroke-width', '2.6');
      if (isBad) {
        circle.setAttribute('fill', '#fee2e2');
        circle.setAttribute('stroke', '#dc2626');
      } else if (isGood) {
        circle.setAttribute('fill', '#d1fae5');
        circle.setAttribute('stroke', '#059669');
      } else if (isCmp) {
        circle.setAttribute('fill', '#fef3c7');
        circle.setAttribute('stroke', '#d97706');
      } else {
        circle.setAttribute('fill', '#ffffff');
        circle.setAttribute('stroke', '#2563eb');
      }
      g.appendChild(circle);

      const txt = document.createElementNS(SVG_NS, 'text');
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('dominant-baseline', 'central');
      txt.setAttribute('font-size', '13');
      txt.setAttribute('font-weight', '800');
      txt.setAttribute('fill', isBad ? '#991b1b' : '#0f172a');
      txt.textContent = n.val;
      g.appendChild(txt);

      if (isAvl) {
        const meta = document.createElementNS(SVG_NS, 'text');
        meta.setAttribute('x', '0');
        meta.setAttribute('y', '31');
        meta.setAttribute('text-anchor', 'middle');
        meta.setAttribute('font-size', '10');
        meta.setAttribute('font-weight', '700');
        meta.setAttribute('fill', isBad ? '#dc2626' : '#94a3b8');
        const bfStr = n.bf > 0 ? `+${n.bf}` : `${n.bf}`;
        meta.textContent = `h:${n.height} BF:${bfStr}`;
        g.appendChild(meta);
      }

      svg.appendChild(g);
    });

    if (isAvl && step.rotationInfo && posMap.has(step.rotationInfo.pivotId)) {
      const p = posMap.get(step.rotationInfo.pivotId);
      const r = 30;
      const d =
        step.rotationInfo.direction === 'RIGHT'
          ? `M ${p.x - r * 0.8} ${p.y - r * 0.55} A ${r} ${r} 0 0 1 ${p.x + r * 0.8} ${p.y - r * 0.55}`
          : `M ${p.x + r * 0.8} ${p.y - r * 0.55} A ${r} ${r} 0 0 0 ${p.x - r * 0.8} ${p.y - r * 0.55}`;
      const arc = document.createElementNS(SVG_NS, 'path');
      arc.setAttribute('d', d);
      arc.setAttribute('fill', 'none');
      arc.setAttribute('stroke', '#dc2626');
      arc.setAttribute('stroke-width', '2.8');
      arc.setAttribute('stroke-dasharray', '4,3');
      arc.setAttribute('marker-end', 'url(#avlArrowHead)');
      svg.appendChild(arc);

      const lbl = document.createElementNS(SVG_NS, 'text');
      lbl.setAttribute('x', p.x);
      lbl.setAttribute('y', p.y - 42);
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '10.5');
      lbl.setAttribute('font-weight', '800');
      lbl.setAttribute('fill', '#dc2626');
      lbl.textContent = step.rotationInfo.label || '';
      svg.appendChild(lbl);
    }

    container.appendChild(svg);
  }

  // ===== 3. SƠ ĐỒ ĐỒ THỊ (BFS, DFS, DIJKSTRA, KRUSKAL) =====
  const GRAPH_NODES = [
    { id: 0, x: 110, y: 150 },
    { id: 1, x: 250, y: 65 },
    { id: 2, x: 250, y: 235 },
    { id: 3, x: 410, y: 65 },
    { id: 4, x: 410, y: 235 },
    { id: 5, x: 550, y: 150 }
  ];

  const GRAPH_EDGES = [
    [0, 1],
    [0, 2],
    [1, 3],
    [1, 4],
    [2, 4],
    [3, 5],
    [4, 5]
  ];

  const DEFAULT_EDGE_WEIGHTS = [4, 2, 5, 3, 1, 8, 6];

  const GRAPH_ADJ = {
    0: [1, 2],
    1: [0, 3, 4],
    2: [0, 4],
    3: [1, 5],
    4: [1, 2, 5],
    5: [3, 4]
  };

  function buildBfsGraphSteps(start) {
    const steps = [];
    const visited = new Set([start]);
    const q = [start];
    const order = [];

    steps.push({
      type: 'graph',
      current: start,
      frontier: [...q],
      visited: [...visited],
      order: [],
      structureLabel: `Queue: [${q.join(', ')}]`,
      description: `Bắt đầu **BFS** từ đỉnh **${start}**: đánh dấu \`visited[${start}] = true\` và đưa **${start}** vào \`Queue\`.`
    });

    while (q.length > 0) {
      const u = q.shift();
      order.push(u);
      const newlyAdded = [];

      for (const v of GRAPH_ADJ[u] || []) {
        if (!visited.has(v)) {
          visited.add(v);
          q.push(v);
          newlyAdded.push(v);
        }
      }

      steps.push({
        type: 'graph',
        current: u,
        frontier: [...q],
        visited: [...visited],
        order: [...order],
        structureLabel: `Queue: [${q.join(', ') || 'rỗng'}]`,
        description: `Lấy đỉnh **${u}** khỏi đầu \`Queue\` và thăm. ${
          newlyAdded.length
            ? `Đẩy các đỉnh kề chưa thăm **[${newlyAdded.join(', ')}]** vào cuối \`Queue\` và đánh dấu \`visited\`.`
            : `Tất cả đỉnh kề của **${u}** đều đã được đánh dấu \`visited\`.`
        }`
      });
    }

    steps.push({
      type: 'graph',
      current: null,
      frontier: [],
      visited: [...visited],
      order: [...order],
      structureLabel: `Queue: [rỗng]`,
      description: `\`Queue\` rỗng -> hoàn tất duyệt **BFS** với thứ tự: **${order.join(' -> ')}**.`
    });

    return steps;
  }

  function buildDfsGraphSteps(start) {
    const steps = [];
    const visited = new Set();
    const order = [];
    const callStack = [];

    steps.push({
      type: 'graph',
      current: start,
      frontier: [start],
      visited: [],
      order: [],
      structureLabel: `Call Stack: [DFS(${start})]`,
      description: `Bắt đầu **DFS** đệ quy từ đỉnh **${start}**.`
    });

    function dfs(u) {
      visited.add(u);
      order.push(u);
      callStack.push(u);

      steps.push({
        type: 'graph',
        current: u,
        frontier: [...callStack],
        visited: [...visited],
        order: [...order],
        structureLabel: `Stack: [${callStack.join(', ')}]`,
        description: `Thăm đỉnh **${u}**, đánh dấu \`visited[${u}] = true\`, xét các đỉnh kề **[${(GRAPH_ADJ[u] || []).join(', ')}]**.`
      });

      for (const v of GRAPH_ADJ[u] || []) {
        if (!visited.has(v)) {
          dfs(v);
          steps.push({
            type: 'graph',
            current: u,
            frontier: [...callStack],
            visited: [...visited],
            order: [...order],
            structureLabel: `Stack: [${callStack.join(', ')}]`,
            description: `Quay lui (\`backtrack\`) về đỉnh **${u}** để kiểm tra các nhánh kề tiếp theo.`
          });
        }
      }

      callStack.pop();
    }

    dfs(start);

    steps.push({
      type: 'graph',
      current: null,
      frontier: [],
      visited: [...visited],
      order: [...order],
      structureLabel: `Stack: [rỗng]`,
      description: `Hoàn tất duyệt **DFS** với thứ tự: **${order.join(' -> ')}**.`
    });

    return steps;
  }

  function buildDijkstraGraphSteps(start, customWeights = null) {
    const weights = GRAPH_EDGES.map((_, idx) =>
      customWeights && customWeights[idx] > 0 ? customWeights[idx] : DEFAULT_EDGE_WEIGHTS[idx]
    );
    const adj = Array.from({ length: GRAPH_NODES.length }, () => []);
    GRAPH_EDGES.forEach(([u, v], idx) => {
      adj[u].push({ to: v, w: weights[idx] });
      adj[v].push({ to: u, w: weights[idx] });
    });

    const n = GRAPH_NODES.length;
    const dist = Array(n).fill(Infinity);
    const parent = Array(n).fill(null);
    const visited = new Set();
    const order = [];
    const steps = [];

    dist[start] = 0;

    const formatDist = () =>
      dist.map((d, i) => `${i}:${d === Infinity ? '∞' : d}`).join(' | ');
    const getTreeEdges = () =>
      parent.map((p, v) => (p !== null ? [p, v] : null)).filter(Boolean);
    const getFrontier = () =>
      dist.map((d, i) => (!visited.has(i) && d < Infinity ? i : -1)).filter(i => i !== -1);

    steps.push({
      type: 'graph',
      edgeWeights: weights,
      current: start,
      frontier: [start],
      visited: [],
      order: [],
      selectedEdges: [],
      structureLabel: `dist: [${formatDist()}]`,
      secondaryLabel: `Đã chốt: chưa có`,
      description: `Khởi tạo **Dijkstra** từ đỉnh nguồn **${start}**: đặt \`dist[${start}] = 0\`, các đỉnh còn lại bằng \`∞\`.`
    });

    while (visited.size < n) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        if (!visited.has(i) && dist[i] < best) {
          best = dist[i];
          u = i;
        }
      }
      if (u === -1) break;

      visited.add(u);
      order.push(u);

      steps.push({
        type: 'graph',
        edgeWeights: weights,
        current: u,
        frontier: getFrontier(),
        visited: [...visited],
        order: [...order],
        selectedEdges: getTreeEdges(),
        structureLabel: `dist: [${formatDist()}]`,
        secondaryLabel: `Đã chốt: ${order.join(' → ')}`,
        description: `Chọn đỉnh **${u}** có \`dist[${u}] = ${dist[u]}\` nhỏ nhất trong các đỉnh chưa chốt và đánh dấu đã chốt.`
      });

      for (const { to: v, w } of adj[u]) {
        if (visited.has(v)) continue;
        const cand = dist[u] + w;
        const improved = cand < dist[v];
        const oldStr = dist[v] === Infinity ? '∞' : dist[v];
        if (improved) {
          dist[v] = cand;
          parent[v] = u;
        }
        steps.push({
          type: 'graph',
          edgeWeights: weights,
          current: u,
          frontier: getFrontier(),
          visited: [...visited],
          order: [...order],
          activeEdge: [u, v],
          selectedEdges: getTreeEdges(),
          structureLabel: `dist: [${formatDist()}]`,
          secondaryLabel: `Đã chốt: ${order.join(' → ')}`,
          description: improved
            ? `Nới lỏng cạnh \`(${u}, ${v})\` trọng số **${w}**: \`${dist[u]} + ${w} = ${cand} < ${oldStr}\` → cập nhật \`dist[${v}] = ${cand}\`.`
            : `Xét cạnh \`(${u}, ${v})\` trọng số **${w}**: \`${dist[u]} + ${w} = ${cand} >= ${oldStr}\` → giữ nguyên \`dist[${v}] = ${oldStr}\`.`
        });
      }
    }

    steps.push({
      type: 'graph',
      edgeWeights: weights,
      current: null,
      frontier: [],
      visited: [...visited],
      order: [...order],
      selectedEdges: getTreeEdges(),
      structureLabel: `dist: [${formatDist()}]`,
      secondaryLabel: `Đường ngắn nhất từ ${start}: đã xong`,
      description: `Hoàn tất **Dijkstra** từ đỉnh **${start}**! Kết quả khoảng cách ngắn nhất: \`[${formatDist()}]\`.`
    });

    return steps;
  }

  function buildKruskalGraphSteps(customWeights = null) {
    const weights = GRAPH_EDGES.map((_, idx) =>
      customWeights && customWeights[idx] > 0 ? customWeights[idx] : DEFAULT_EDGE_WEIGHTS[idx]
    );
    const edges = GRAPH_EDGES
      .map(([u, v], idx) => ({ u, v, w: weights[idx] }))
      .sort((a, b) => a.w - b.w);

    const n = GRAPH_NODES.length;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const union = (a, b) => {
      const ra = find(a);
      const rb = find(b);
      if (ra === rb) return false;
      parent[rb] = ra;
      return true;
    };

    const mstEdges = [];
    const connectedNodes = new Set();
    let totalWeight = 0;
    const steps = [];

    const edgeSummary = edges.map(e => `(${e.u}-${e.v}:${e.w})`).join(', ');

    steps.push({
      type: 'graph',
      edgeWeights: weights,
      current: null,
      frontier: [],
      visited: [],
      order: [],
      selectedEdges: [],
      structureLabel: `Cạnh tăng dần: ${edgeSummary}`,
      secondaryLabel: `MST: 0 cạnh • Tổng = 0`,
      description: `Khởi tạo **Kruskal**: sắp xếp ${edges.length} cạnh theo trọng số tăng dần: \`${edgeSummary}\`.`
    });

    for (const e of edges) {
      steps.push({
        type: 'graph',
        edgeWeights: weights,
        current: null,
        frontier: [e.u, e.v],
        visited: [...connectedNodes],
        order: [],
        activeEdge: [e.u, e.v],
        selectedEdges: mstEdges.map(m => [m.u, m.v]),
        structureLabel: `Đang xét: (${e.u}, ${e.v}) trọng số ${e.w}`,
        secondaryLabel: `MST: ${mstEdges.length}/${n - 1} cạnh • Tổng = ${totalWeight}`,
        description: `Xét cạnh nhỏ nhất tiếp theo \`(${e.u}, ${e.v})\` có trọng số **${e.w}**.`
      });

      if (union(e.u, e.v)) {
        mstEdges.push(e);
        connectedNodes.add(e.u);
        connectedNodes.add(e.v);
        totalWeight += e.w;

        steps.push({
          type: 'graph',
          edgeWeights: weights,
          current: null,
          frontier: [],
          visited: [...connectedNodes],
          order: [],
          selectedEdges: mstEdges.map(m => [m.u, m.v]),
          structureLabel: `Đã nối (${e.u}, ${e.v}) — không tạo chu trình`,
          secondaryLabel: `MST: ${mstEdges.length}/${n - 1} cạnh • Tổng = ${totalWeight}`,
          description: `**Chọn cạnh \`(${e.u}, ${e.v})\` (w = ${e.w})**: 2 đỉnh khác thành phần liên thông → thêm vào MST (tổng = **${totalWeight}**).`
        });

        if (mstEdges.length === n - 1) break;
      } else {
        steps.push({
          type: 'graph',
          edgeWeights: weights,
          current: null,
          frontier: [e.u, e.v],
          visited: [...connectedNodes],
          order: [],
          rejectedEdge: [e.u, e.v],
          selectedEdges: mstEdges.map(m => [m.u, m.v]),
          structureLabel: `Bỏ qua (${e.u}, ${e.v}) — tạo chu trình!`,
          secondaryLabel: `MST: ${mstEdges.length}/${n - 1} cạnh • Tổng = ${totalWeight}`,
          description: `**Bỏ qua cạnh \`(${e.u}, ${e.v})\` (w = ${e.w})**: đỉnh \`${e.u}\` và \`${e.v}\` đã cùng tập liên thông → thêm sẽ tạo **chu trình**.`
        });
      }
    }

    steps.push({
      type: 'graph',
      edgeWeights: weights,
      current: null,
      frontier: [],
      visited: [...connectedNodes],
      order: [],
      selectedEdges: mstEdges.map(m => [m.u, m.v]),
      structureLabel: `Cạnh MST: ${mstEdges.map(m => `(${m.u}-${m.v})`).join(', ')}`,
      secondaryLabel: `Hoàn tất MST • Tổng trọng số = ${totalWeight}`,
      description: `Hoàn tất **Kruskal**: đã đủ **${mstEdges.length}** cạnh tạo cây khung nhỏ nhất với tổng trọng số = **${totalWeight}**.`
    });

    return steps;
  }

  function renderGraphSvgToContainer(container, step) {
    container.innerHTML = '';

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 660 290');
    svg.setAttribute('class', 'sim-graph-svg');

    const nodeMap = new Map(GRAPH_NODES.map(n => [n.id, n]));
    const visitedSet = new Set(step.visited || []);
    const frontierSet = new Set(step.frontier || []);
    const selectedList = step.selectedEdges || [];
    const edgeMatch = (pair, u, v) =>
      pair && ((pair[0] === u && pair[1] === v) || (pair[0] === v && pair[1] === u));

    GRAPH_EDGES.forEach(([u, v], idx) => {
      const a = nodeMap.get(u);
      const b = nodeMap.get(v);
      const isSelected = selectedList.some(p => edgeMatch(p, u, v));
      const isRejected = edgeMatch(step.rejectedEdge, u, v);
      const isActive = edgeMatch(step.activeEdge, u, v) ||
        (!step.edgeWeights && (step.current === u || step.current === v));

      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', a.x);
      line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x);
      line.setAttribute('y2', b.y);

      if (isRejected) {
        line.setAttribute('stroke', '#ef4444');
        line.setAttribute('stroke-width', '3.2');
        line.setAttribute('stroke-dasharray', '5,4');
      } else if (isActive) {
        line.setAttribute('stroke', '#f59e0b');
        line.setAttribute('stroke-width', '3.6');
      } else if (isSelected) {
        line.setAttribute('stroke', '#10b981');
        line.setAttribute('stroke-width', '3.6');
      } else {
        line.setAttribute('stroke', '#94a3b8');
        line.setAttribute('stroke-width', '2.2');
      }
      svg.appendChild(line);

      if (step.edgeWeights && step.edgeWeights[idx] !== undefined) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const pill = document.createElementNS(SVG_NS, 'rect');
        pill.setAttribute('x', mx - 12);
        pill.setAttribute('y', my - 10);
        pill.setAttribute('width', '24');
        pill.setAttribute('height', '20');
        pill.setAttribute('rx', '6');
        pill.setAttribute('fill', isRejected ? '#fee2e2' : isActive ? '#fef3c7' : isSelected ? '#d1fae5' : '#f1f5f9');
        pill.setAttribute('stroke', isRejected ? '#ef4444' : isActive ? '#d97706' : isSelected ? '#059669' : '#94a3b8');
        pill.setAttribute('stroke-width', '1.4');
        svg.appendChild(pill);

        const wTxt = document.createElementNS(SVG_NS, 'text');
        wTxt.setAttribute('x', mx);
        wTxt.setAttribute('y', my);
        wTxt.setAttribute('text-anchor', 'middle');
        wTxt.setAttribute('dominant-baseline', 'central');
        wTxt.setAttribute('font-size', '11');
        wTxt.setAttribute('font-weight', '800');
        wTxt.setAttribute('fill', '#0f172a');
        wTxt.textContent = step.edgeWeights[idx];
        svg.appendChild(wTxt);
      }
    });

    GRAPH_NODES.forEach(n => {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('transform', `translate(${n.x}, ${n.y})`);

      const isCurrent = step.current === n.id;
      const inFrontier = frontierSet.has(n.id);
      const isVisited = visitedSet.has(n.id);

      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('r', '24');
      circle.setAttribute('stroke-width', '3');

      if (isCurrent) {
        circle.setAttribute('fill', '#fef3c7');
        circle.setAttribute('stroke', '#d97706');
      } else if (inFrontier) {
        circle.setAttribute('fill', '#dbeafe');
        circle.setAttribute('stroke', '#2563eb');
      } else if (isVisited) {
        circle.setAttribute('fill', '#d1fae5');
        circle.setAttribute('stroke', '#059669');
      } else {
        circle.setAttribute('fill', '#ffffff');
        circle.setAttribute('stroke', '#64748b');
      }
      g.appendChild(circle);

      const txt = document.createElementNS(SVG_NS, 'text');
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('dominant-baseline', 'central');
      txt.setAttribute('font-size', '15');
      txt.setAttribute('font-weight', '800');
      txt.setAttribute('fill', '#0f172a');
      txt.textContent = n.id;
      g.appendChild(txt);

      if (!step.edgeWeights) {
        const tag = document.createElementNS(SVG_NS, 'text');
        tag.setAttribute('x', '0');
        tag.setAttribute('y', '35');
        tag.setAttribute('text-anchor', 'middle');
        tag.setAttribute('font-size', '10');
        tag.setAttribute('font-weight', '700');
        tag.setAttribute('fill', isCurrent ? '#b45309' : isVisited ? '#047857' : '#94a3b8');
        tag.textContent = isCurrent ? 'Đang xét' : inFrontier ? 'Trong hàng' : isVisited ? 'Đã thăm' : '';
        g.appendChild(tag);
      }

      svg.appendChild(g);
    });

    container.appendChild(svg);

    const statusBar = document.createElement('div');
    statusBar.className = 'sim-graph-status';
    const secondText = step.secondaryLabel
      ? step.secondaryLabel
      : `Thứ tự thăm: ${step.order.length ? step.order.join(' → ') : 'chưa có'}`;
    statusBar.innerHTML = `
      <span class="sim-cell active">${step.structureLabel}</span>
      <span class="sim-cell done">${secondText}</span>
    `;
    container.appendChild(statusBar);
  }

  // ===== 4. SƠ ĐỒ CÂY HEAP & MẢNG (HEAP SORT: SIFT-DOWN / SIFT-UP) =====
  function buildHeapSortSteps(inputArr, mode = 'down') {
    const a = [...inputArr];
    const n = a.length;
    const steps = [];
    let heapSize = n;
    let cmpCount = 0;
    let swapCount = 0;

    const snap = (desc, opts = {}) => {
      steps.push({
        type: 'heap',
        isSort: true,
        cmpCount,
        swapCount,
        arr: [...a],
        heapSize,
        compareIdx: opts.compareIdx || [],
        swapIdx: opts.swapIdx || [],
        activeIdx: opts.activeIdx || [],
        description: desc
      });
    };

    function siftDown(i) {
      while (2 * i + 1 < heapSize) {
        let j = 2 * i + 1;
        if (j + 1 < heapSize) {
          cmpCount++;
          snap(
            `So sánh hai con của nút \`${i}\`: \`a[${j}] = ${a[j]}\` và \`a[${j + 1}] = ${a[j + 1]}\`.`,
            { compareIdx: [j, j + 1], activeIdx: [i] }
          );
          if (a[j + 1] > a[j]) j++;
        }
        cmpCount++;
        snap(
          `So sánh cha \`a[${i}] = ${a[i]}\` với con lớn hơn \`a[${j}] = ${a[j]}\`.`,
          { compareIdx: [i, j] }
        );
        if (a[i] >= a[j]) {
          snap(
            `\`${a[i]} >= ${a[j]}\`: nút \`${i}\` đã thỏa Max-Heap, dừng \`siftDown\`.`,
            { activeIdx: [i] }
          );
          return;
        }
        [a[i], a[j]] = [a[j], a[i]];
        swapCount++;
        snap(
          `**Đổi chỗ lần thứ ${swapCount}:** Hoán đổi \`a[${i}]\` và \`a[${j}]\` (\`${a[j]}\` chìm xuống vị trí \`${j}\`).`,
          { swapIdx: [i, j] }
        );
        i = j;
      }
    }

    function siftUp(i) {
      while (i > 0) {
        const p = (i - 1) >> 1;
        cmpCount++;
        snap(
          `So sánh \`a[${i}] = ${a[i]}\` với cha \`a[${p}] = ${a[p]}\`.`,
          { compareIdx: [i, p] }
        );
        if (a[i] <= a[p]) {
          snap(
            `\`${a[i]} <= ${a[p]}\`: đã thỏa Max-Heap, dừng \`siftUp\`.`,
            { activeIdx: [i] }
          );
          return;
        }
        [a[i], a[p]] = [a[p], a[i]];
        swapCount++;
        snap(
          `**Đổi chỗ lần thứ ${swapCount}:** Hoán đổi \`a[${i}]\` và \`a[${p}]\` (\`${a[p]}\` nổi lên vị trí \`${p}\`).`,
          { swapIdx: [i, p] }
        );
        i = p;
      }
    }

    snap(
      `Mảng ban đầu: **[${a.join(', ')}]**. Pha 1: Dựng Max-Heap bằng **${mode === 'up' ? 'Sift-up' : 'Sift-down'}**.`
    );

    if (mode === 'up') {
      for (let i = 1; i < heapSize; i++) {
        snap(`Xét phần tử \`a[${i}] = ${a[i]}\` để \`siftUp\` lên vị trí hợp lệ.`, { activeIdx: [i] });
        siftUp(i);
      }
    } else {
      for (let i = (heapSize >> 1) - 1; i >= 0; i--) {
        snap(`Vun đống (\`siftDown\`) tại nút \`${i}\` (giá trị **${a[i]}**).`, { activeIdx: [i] });
        siftDown(i);
      }
    }

    snap(
      `Đã dựng xong **Max-Heap**: **[${a.join(', ')}]** (gốc **${a[0]}** lớn nhất). Pha 2: Sắp xếp.`,
      { activeIdx: [0] }
    );

    for (let end = n - 1; end > 0; end--) {
      [a[0], a[end]] = [a[end], a[0]];
      swapCount++;
      snap(
        `**Đổi chỗ lần thứ ${swapCount}:** Đưa Max ở gốc (**${a[end]}**) về cuối heap (\`index = ${end}\`).`,
        { swapIdx: [0, end] }
      );
      heapSize = end;
      snap(
        `Cố định **${a[end]}** tại vị trí \`${end}\`, thu nhỏ heap còn \`${end}\` phần tử và \`siftDown(0)\`.`,
        { activeIdx: [0] }
      );
      siftDown(0);
    }

    heapSize = 0;
    snap(`Hoàn tất **Heap Sort**: **[${a.join(', ')}]**. Tổng: **${cmpCount}** so sánh, **${swapCount}** đổi chỗ.`);
    return steps;
  }

  function renderHeapSvgToContainer(container, step) {
    container.innerHTML = '';
    const arr = step.arr || [];
    const n = arr.length;
    if (!n) return;

    const cmpSet = new Set(step.compareIdx || []);
    const swapSet = new Set(step.swapIdx || []);
    const actSet = new Set(step.activeIdx || []);

    const getState = (i) => {
      if (swapSet.has(i)) return 'swap';
      if (i >= step.heapSize) return 'done';
      if (cmpSet.has(i)) return 'compare';
      if (actSet.has(i)) return 'active';
      return '';
    };

    const maxDepth = Math.floor(Math.log2(n));
    const svgW = 640;
    const padTop = 34;
    const levelH = 66;
    const svgH = Math.max(210, padTop + maxDepth * levelH + 46);

    const pos = (i) => {
      const d = Math.floor(Math.log2(i + 1));
      return {
        x: (svgW * (i - Math.pow(2, d) + 1.5)) / Math.pow(2, d),
        y: padTop + d * levelH
      };
    };

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svg.setAttribute('class', 'sim-tree-svg');

    for (let i = 1; i < n; i++) {
      const p = pos((i - 1) >> 1);
      const c = pos(i);
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', p.x);
      line.setAttribute('y1', p.y);
      line.setAttribute('x2', c.x);
      line.setAttribute('y2', c.y);
      const sortedOut = i >= step.heapSize;
      line.setAttribute('stroke', sortedOut ? '#475569' : '#94a3b8');
      line.setAttribute('stroke-width', '2');
      if (sortedOut) line.setAttribute('stroke-dasharray', '4,4');
      svg.appendChild(line);
    }

    for (let i = 0; i < n; i++) {
      const { x, y } = pos(i);
      const st = getState(i);
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('transform', `translate(${x}, ${y})`);

      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('r', '19');
      circle.setAttribute('stroke-width', st ? '3' : '2');

      if (st === 'swap') {
        circle.setAttribute('fill', '#fee2e2');
        circle.setAttribute('stroke', '#dc2626');
      } else if (st === 'done') {
        circle.setAttribute('fill', '#d1fae5');
        circle.setAttribute('stroke', '#059669');
      } else if (st === 'compare') {
        circle.setAttribute('fill', '#fef3c7');
        circle.setAttribute('stroke', '#d97706');
      } else if (st === 'active') {
        circle.setAttribute('fill', '#dbeafe');
        circle.setAttribute('stroke', '#2563eb');
      } else {
        circle.setAttribute('fill', '#ffffff');
        circle.setAttribute('stroke', '#64748b');
      }
      g.appendChild(circle);

      const txt = document.createElementNS(SVG_NS, 'text');
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('dominant-baseline', 'central');
      txt.setAttribute('font-size', '13');
      txt.setAttribute('font-weight', '800');
      txt.setAttribute('fill', st === 'swap' ? '#991b1b' : '#0f172a');
      txt.textContent = arr[i];
      g.appendChild(txt);

      const idxLabel = document.createElementNS(SVG_NS, 'text');
      idxLabel.setAttribute('x', '0');
      idxLabel.setAttribute('y', '28');
      idxLabel.setAttribute('text-anchor', 'middle');
      idxLabel.setAttribute('font-size', '10');
      idxLabel.setAttribute('font-weight', '600');
      idxLabel.setAttribute('fill', '#94a3b8');
      idxLabel.textContent = i;
      g.appendChild(idxLabel);

      svg.appendChild(g);
    }

    const wrap = document.createElement('div');
    wrap.style.width = '100%';
    wrap.appendChild(svg);

    const arrRow = document.createElement('div');
    arrRow.style.cssText = 'display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:10px;';

    arr.forEach((v, i) => {
      const st = getState(i);
      const cell = document.createElement('div');
      cell.className = 'sim-cell';
      if (st === 'done' || st === 'compare' || st === 'active') {
        cell.classList.add(st);
      } else if (st === 'swap') {
        cell.style.borderColor = '#ef4444';
        cell.style.background = 'rgba(239, 68, 68, 0.22)';
      }
      cell.style.minWidth = '40px';
      cell.style.display = 'flex';
      cell.style.flexDirection = 'column';
      cell.style.alignItems = 'center';
      cell.style.lineHeight = '1.25';
      cell.innerHTML = `<span>${v}</span><small style="font-size:11px;opacity:0.7;font-weight:500;">${i}</small>`;
      arrRow.appendChild(cell);
    });

    const legend = document.createElement('div');
    legend.style.cssText = 'text-align:center;font-size:12px;opacity:0.75;margin-top:8px;';
    legend.textContent = 'Xanh dương: đang xét · Vàng: so sánh · Đỏ: vừa đổi chỗ · Xanh lá: đã cố định cuối mảng';

    wrap.appendChild(arrRow);
    wrap.appendChild(legend);
    container.appendChild(wrap);
  }

  window.TreeSim = {
    buildBstSteps: buildBstSequenceSteps,
    buildAvlSteps: buildAvlSequenceSteps,
    render: renderTreeSvgToContainer
  };

  window.GraphSim = {
    buildBfsSteps: buildBfsGraphSteps,
    buildDfsSteps: buildDfsGraphSteps,
    buildDijkstraSteps: buildDijkstraGraphSteps,
    buildKruskalSteps: buildKruskalGraphSteps,
    render: renderGraphSvgToContainer
  };

  window.HeapSim = {
    buildSteps: buildHeapSortSteps,
    render: renderHeapSvgToContainer
  };
})();