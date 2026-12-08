/**
 * Binary Search Tree (BST) disusun berdasarkan harga produk (price)
 * untuk pencarian rentang harga menggunakan traversal Preorder, Inorder, dan Postorder.
 *
 * Kompleksitas Waktu Traversal: O(n)
 * - Pendekatan Iteratif: menggunakan Stack eksplisit
 * - Pendekatan Rekursif: menggunakan Call Stack fungsi
 */

export class BSTNode {
  constructor(product, tieKey) {
    this.product = product;
    this.price = product.price;
    this.tieKey = tieKey;
    this.left = null;
    this.right = null;
  }
}

/**
 * Membandingkan kunci BST (harga primer, lalu tieKey sekunder untuk harga kembar).
 */
function compareNodeKey(priceA, tieA, priceB, tieB) {
  if (priceA < priceB) return -1;
  if (priceA > priceB) return 1;
  if (tieA < tieB) return -1;
  if (tieA > tieB) return 1;
  return 0;
}

/**
 * Menyisipkan satu produk ke dalam BST secara iteratif (menghindari stack overflow saat build).
 */
export function insertIterative(root, product, tieKey) {
  const newNode = new BSTNode(product, tieKey);
  if (!root) return newNode;

  let current = root;
  while (true) {
    const cmp = compareNodeKey(newNode.price, newNode.tieKey, current.price, current.tieKey);
    if (cmp < 0) {
      if (!current.left) {
        current.left = newNode;
        break;
      }
      current = current.left;
    } else {
      if (!current.right) {
        current.right = newNode;
        break;
      }
      current = current.right;
    }
  }
  return root;
}

/**
 * Membangun BST dari n produk.
 * Menggunakan pengacakan Fisher-Yates sebelum penyisipan agar tinggi pohon rata-rata O(log n)
 * sehingga traversal rekursif aman dijalankan hingga n = 50.000+ tanpa Call Stack overflow.
 */
export function buildPriceBST(products, count) {
  const limit = Math.min(count ?? products.length, products.length);
  if (limit <= 0) return null;

  const indices = new Array(limit);
  for (let i = 0; i < limit; i++) {
    indices[i] = i;
  }

  // Fisher-Yates shuffle deterministik berbasis LCG agar hasil konsisten & seimbang
  let seed = 0x9e3779b9 ^ limit;
  for (let i = limit - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  let root = null;
  for (let i = 0; i < limit; i++) {
    const idx = indices[i];
    root = insertIterative(root, products[idx], idx);
  }
  return root;
}

/**
 * Traversal BST Rekursif (Preorder / Inorder / Postorder) untuk pencarian rentang harga [minPrice, maxPrice].
 * Kompleksitas waktu: O(n), Kompleksitas ruang: O(h) Call Stack.
 */
export function searchRangeRecursive(root, minPrice, maxPrice, order = 'preorder', collectMatches = true) {
  const matches = [];
  let visited = 0;

  if (!root) {
    return { matches, visited };
  }

  function checkNode(node) {
    visited++;
    if (node.price >= minPrice && node.price <= maxPrice && collectMatches) {
      matches.push(node.product);
    }
  }

  function preorder(node) {
    if (!node) return;
    checkNode(node);
    preorder(node.left);
    preorder(node.right);
  }

  function inorder(node) {
    if (!node) return;
    inorder(node.left);
    checkNode(node);
    inorder(node.right);
  }

  function postorder(node) {
    if (!node) return;
    postorder(node.left);
    postorder(node.right);
    checkNode(node);
  }

  if (order === 'inorder') {
    inorder(root);
  } else if (order === 'postorder') {
    postorder(root);
  } else {
    preorder(root);
  }

  return { matches, visited };
}

/**
 * Traversal BST Iteratif (Preorder / Inorder / Postorder) menggunakan Stack eksplisit.
 * Kompleksitas waktu: O(n), Kompleksitas ruang: O(h) Stack eksplisit.
 */
export function searchRangeIterative(root, minPrice, maxPrice, order = 'preorder', collectMatches = true) {
  const matches = [];
  let visited = 0;

  if (!root) {
    return { matches, visited };
  }

  if (order === 'inorder') {
    const stack = [];
    let curr = root;
    while (curr !== null || stack.length > 0) {
      while (curr !== null) {
        stack.push(curr);
        curr = curr.left;
      }
      curr = stack.pop();
      visited++;
      if (curr.price >= minPrice && curr.price <= maxPrice && collectMatches) {
        matches.push(curr.product);
      }
      curr = curr.right;
    }
    return { matches, visited };
  }

  if (order === 'postorder') {
    const stack = [];
    let curr = root;
    let lastVisited = null;

    while (curr !== null || stack.length > 0) {
      while (curr !== null) {
        stack.push(curr);
        curr = curr.left;
      }
      const peekNode = stack[stack.length - 1];
      if (peekNode.right !== null && lastVisited !== peekNode.right) {
        curr = peekNode.right;
      } else {
        visited++;
        if (peekNode.price >= minPrice && peekNode.price <= maxPrice && collectMatches) {
          matches.push(peekNode.product);
        }
        lastVisited = stack.pop();
      }
    }
    return { matches, visited };
  }

  // Default: preorder (Root -> Left -> Right)
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    visited++;
    if (node.price >= minPrice && node.price <= maxPrice && collectMatches) {
      matches.push(node.product);
    }
    if (node.right !== null) stack.push(node.right);
    if (node.left !== null) stack.push(node.left);
  }

  return { matches, visited };
}

/**
 * Menghitung statistik struktur pohon (jumlah simpul, kedalaman maksimal, harga min/max) secara iteratif.
 */
export function getTreeStats(root) {
  if (!root) {
    return { totalNodes: 0, maxDepth: 0, minTreePrice: 0, maxTreePrice: 0 };
  }

  let totalNodes = 0;
  let maxDepth = 0;
  const stack = [{ node: root, depth: 1 }];

  while (stack.length > 0) {
    const { node, depth } = stack.pop();
    totalNodes++;
    if (depth > maxDepth) maxDepth = depth;
    if (node.left) stack.push({ node: node.left, depth: depth + 1 });
    if (node.right) stack.push({ node: node.right, depth: depth + 1 });
  }

  let minNode = root;
  while (minNode.left) minNode = minNode.left;
  let maxNode = root;
  while (maxNode.right) maxNode = maxNode.right;

  return {
    totalNodes,
    maxDepth,
    minTreePrice: minNode.price,
    maxTreePrice: maxNode.price,
  };
}

