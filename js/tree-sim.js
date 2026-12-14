// Bộ mô phỏng trực quan bằng SVG cho Cây (BST, AVL) và Đồ thị (BFS, DFS)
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
        meta.setAttribute('fill', isBad ? '#dc2626' : '#475569');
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

  // ===== 3. SƠ ĐỒ ĐỒ THỊ (BFS & DFS) =====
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

  function renderGraphSvgToContainer(container, step) {
    container.innerHTML = '';

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 660 290');
    svg.setAttribute('class', 'sim-graph-svg');

    const nodeMap = new Map(GRAPH_NODES.map(n => [n.id, n]));
    const visitedSet = new Set(step.visited || []);
    const frontierSet = new Set(step.frontier || []);

    GRAPH_EDGES.forEach(([u, v]) => {
      const a = nodeMap.get(u);
      const b = nodeMap.get(v);
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', a.x);
      line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x);
      line.setAttribute('y2', b.y);
      const activeEdge = step.current === u || step.current === v;
      line.setAttribute('stroke', activeEdge ? '#f59e0b' : '#94a3b8');
      line.setAttribute('stroke-width', activeEdge ? '3' : '2.2');
      svg.appendChild(line);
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

      const tag = document.createElementNS(SVG_NS, 'text');
      tag.setAttribute('x', '0');
      tag.setAttribute('y', '35');
      tag.setAttribute('text-anchor', 'middle');
      tag.setAttribute('font-size', '10');
      tag.setAttribute('font-weight', '700');
      tag.setAttribute('fill', isCurrent ? '#b45309' : isVisited ? '#047857' : '#64748b');
      tag.textContent = isCurrent ? 'Đang xét' : inFrontier ? 'Trong hàng' : isVisited ? 'Đã thăm' : '';
      g.appendChild(tag);

      svg.appendChild(g);
    });

    container.appendChild(svg);

    const statusBar = document.createElement('div');
    statusBar.className = 'sim-graph-status';
    statusBar.innerHTML = `
      <span class="sim-cell active">${step.structureLabel}</span>
      <span class="sim-cell done">Thứ tự thăm: ${step.order.length ? step.order.join(' → ') : 'chưa có'}</span>
    `;
    container.appendChild(statusBar);
  }

  window.TreeSim = {
    buildBstSteps: buildBstSequenceSteps,
    buildAvlSteps: buildAvlSequenceSteps,
    render: renderTreeSvgToContainer
  };

  window.GraphSim = {
    buildBfsSteps: buildBfsGraphSteps,
    buildDfsSteps: buildDfsGraphSteps,
    render: renderGraphSvgToContainer
  };
})();