const chart = echarts.init(document.getElementById('chart'));
let fullData = null;

fetch('./data.json')
  .then((res) => {
    if (!res.ok) {
      throw new Error('Erro ao carregar data.json');
    }
    return res.json();
  })
  .then((treeData) => {
    fullData = treeData;
    const transformedData = transformLinks(treeData);
    initChart(transformedData);
  })
  .catch((err) => {
    console.error(err);
  });

function transformLinks(node) {
  const newNode = { name: node.name };

  if (node.description) {
    newNode.description = node.description;
  }

  // If node has links array, convert them to children
  if (node.links && Array.isArray(node.links)) {
    newNode.children = node.links.map((link) => ({
      name: link.label,
      url: link.url,
      description: link.description,
      tags: link.tags || [],
    }));
  }

  // If node has children, recursively transform them
  if (node.children && Array.isArray(node.children)) {
    const transformedChildren = node.children.map((child) =>
      transformLinks(child),
    );

    // Merge with any children created from links
    if (newNode.children) {
      newNode.children = [...transformedChildren, ...newNode.children];
    } else {
      newNode.children = transformedChildren;
    }
  }

  return newNode;
}

function filterTree(node, query) {
  const q = query.toLowerCase();

  // Check if this node itself matches
  const nameMatch = node.name && node.name.toLowerCase().includes(q);
  const descMatch =
    node.description && node.description.toLowerCase().includes(q);
  const tagMatch =
    node.tags &&
    Array.isArray(node.tags) &&
    node.tags.some((t) => t.toLowerCase().includes(q));
  const selfMatch = nameMatch || descMatch || tagMatch;

  // Leaf node (link) — return it only if it matches
  if (!node.children || node.children.length === 0) {
    return selfMatch ? { ...node } : null;
  }

  // Branch node — filter children recursively
  const filteredChildren = node.children
    .map((child) => filterTree(child, query))
    .filter(Boolean);

  // Keep branch if it has matching children or matches itself
  if (filteredChildren.length > 0 || selfMatch) {
    return {
      ...node,
      children: filteredChildren.length > 0 ? filteredChildren : node.children,
    };
  }

  return null;
}

function countLeaves(node) {
  if (!node.children || node.children.length === 0) {
    return node.url ? 1 : 0;
  }
  return node.children.reduce((sum, child) => sum + countLeaves(child), 0);
}

function initChart(data) {
  const option = {
    tooltip: {
      trigger: 'item',
      triggerOn: 'mousemove',
      formatter: (params) => {
        const { url, description, tags } = params.data || {};
        let tooltip = params.name;
        if (description) {
          tooltip += `<br/><span style="color:#94a3b8; font-size:12px">${description}</span>`;
        }
        if (tags && tags.length > 0) {
          tooltip += `<br/><span style="color:#64748b; font-size:11px">${tags.join(' · ')}</span>`;
        }
        if (url) {
          tooltip +=
            '<br/><span style="color:#38bdf8">Clique para abrir</span>';
        }
        return tooltip;
      },
    },
    zoomOnMouseWheel: true,
    moveOnMouseMove: true,
    moveOnMouseWheel: true,
    series: [
      {
        type: 'tree',
        roam: 'move',
        data: [data],
        orient: 'LR',
        expandAndCollapse: true,
        symbolSize: 12,
        animationDuration: 750,
        nodeGap: 24,
        layerPadding: 120,
        label: {
          position: 'left',
          verticalAlign: 'middle',
          align: 'right',
          fontSize: 15,
          fontWeight: 600,
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          color: '#f1f5f9',
          textBorderColor: 'rgba(15, 23, 42, 0.8)',
          textBorderWidth: 2,
          textShadowColor: 'rgba(0, 0, 0, 0.5)',
          textShadowBlur: 4,
          formatter: (params) =>
            params.data.url ? `🔗 ${params.name}` : params.name,
        },
        itemStyle: {
          color: (params) => (params.data.url ? '#38bdf8' : '#94a3b8'),
        },
        lineStyle: {
          color: '#475569',
        },
      },
    ],
  };

  chart.setOption(option);

  chart.on('click', (params) => {
    const { url } = params.data || {};
    if (url) {
      window.open(url, '_blank');
    }
  });
}

// Filter logic
const filterInput = document.getElementById('filter-input');
const filterCount = document.getElementById('filter-count');
let debounceTimer = null;

filterInput.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    applyFilter(filterInput.value.trim());
  }, 250);
});

function applyFilter(query) {
  if (!fullData) return;

  const transformed = transformLinks(fullData);

  if (!query) {
    chart.setOption({ series: [{ data: [transformed], initialTreeDepth: 2 }] });
    filterCount.classList.remove('visible');
    filterCount.textContent = '';
    return;
  }

  const filtered = filterTree(transformed, query);

  if (!filtered) {
    chart.setOption({
      series: [{ data: [{ name: 'No results', children: [] }], initialTreeDepth: -1 }],
    });
    filterCount.textContent = '0 results';
    filterCount.classList.add('visible');
    return;
  }

  const count = countLeaves(filtered);
  filterCount.textContent = `${count} result${count !== 1 ? 's' : ''}`;
  filterCount.classList.add('visible');

  chart.setOption({ series: [{ data: [filtered], initialTreeDepth: -1 }] });
}

// Responsivo
window.addEventListener('resize', () => {
  chart.resize();
});
