document.addEventListener('DOMContentLoaded', () => {

  // ==========================================
  // 1. UNIVERSAL SEARCH FUNCTIONALITY
  // ==========================================
  const searchInput = document.querySelector('.search-container input');
  const searchBtn = document.querySelector('.search-btn');

  function performSearch() {
    if (!searchInput) return;

    const query = searchInput.value.toLowerCase().trim();

    // Select all cards, slots, or items present on the current page
    const items = document.querySelectorAll(
      '.game-card, .game-slot, .side-game-item, .placeholder-item'
    );

    items.forEach(item => {
      // Find title inside card or fallback to whole item's text content
      const titleElement = item.querySelector('.game-title, h3, .placeholder-text');
      const textToSearch = titleElement 
        ? titleElement.textContent.toLowerCase() 
        : item.textContent.toLowerCase();

      // Check for match
      const isMatch = textToSearch.includes(query);

      // Handle slot-based visibility toggles
      if (item.classList.contains('game-slot')) {
        if (isMatch) {
          item.classList.add('is-visible');
        } else {
          item.classList.remove('is-visible');
        }
      } else {
        // Standard display toggle
        item.style.display = isMatch ? '' : 'none';
      }
    });
  }

  // Attach search listeners safely
  if (searchBtn) {
    searchBtn.addEventListener('click', (e) => {
      e.preventDefault();
      performSearch();
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', performSearch); // Filters live as you type
    searchInput.addEventListener('keyup', (e) => {
      if (e.key === 'Enter') performSearch();
    });
  }

  // ==========================================
  // 2. OVERLAY & RIBBON TOGGLE (SAFE)
  // ==========================================
  const ribbonBtn = document.querySelector('.ribbon-btn');
  const overlayPanel = document.querySelector('.placeholder-overlay');
  const controlDropdownBtn = document.querySelector('.control-bar .dropdown-btn');

  function toggleOverlay() {
    if (overlayPanel) {
      overlayPanel.classList.toggle('active');
    }
  }

  if (ribbonBtn) ribbonBtn.addEventListener('click', toggleOverlay);
  if (controlDropdownBtn) controlDropdownBtn.addEventListener('click', toggleOverlay);

  // ==========================================
  // 3. UNIVERSAL CART BADGE COUNTER
  // ==========================================
  function updateCartBadge() {
    const badge = document.querySelector('.cart-badge');
    if (!badge) return;

    // Retrieve cart items from LocalStorage (if any exist)
    const cart = JSON.parse(localStorage.getItem('cartItems')) || [];
    const totalCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

    if (totalCount > 0) {
      badge.textContent = totalCount;
      badge.classList.add('active');
    } else {
      badge.classList.remove('active');
    }
  }

  // Run badge update on load
  updateCartBadge();
});