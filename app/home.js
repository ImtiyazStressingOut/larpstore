const API_BASE = 'http://localhost:3000/api';

let cartItemCount = 0;
let selectedQuantity = 1;
let selectedGame = null;
let selectedGameIndex = null;
let currentUserRole = 'customer';
let currentGenreFilter = 'All';
let cachedGames = [];

document.addEventListener('DOMContentLoaded', () => {
  initUser();
  loadGamesCatalog();
  attachGlobalEventListeners();
});

function initUser() {
  const rawUser = localStorage.getItem('currentUser');
  let user = null;
  if (rawUser) {
    try { user = JSON.parse(rawUser); } catch (e) { console.error(e); }
  }

  const userRole = user?.role || localStorage.getItem('user_role') || localStorage.getItem('role') || 'customer';
  currentUserRole = userRole.toLowerCase();

  const userName = user?.full_name || user?.name || localStorage.getItem('user_name');
  const profileElement = document.getElementById('profileName');
  if (profileElement) profileElement.textContent = userName ? userName.toUpperCase() : 'GUEST USER';

  const adminBtn = document.getElementById('adminDashboardBtn');
  if (adminBtn) adminBtn.style.display = (currentUserRole === 'admin') ? 'inline-flex' : 'none';
}

async function loadGamesCatalog() {
  updateWishlistBadge();
  
  try {
    const response = await fetch(`${API_BASE}/games`);
    const serverGames = await response.json();
    
    const localCache = localStorage.getItem('larp_games_cache');
    if (localCache) {
      const parsedCache = JSON.parse(localCache);
      cachedGames = serverGames.map(serverGame => {
        const cached = parsedCache.find(g => g.id === serverGame.id || g.title === serverGame.title);
        if (cached && cached.reviews) {
          serverGame.reviews = cached.reviews;
        }
        return serverGame;
      });
    } else {
      cachedGames = serverGames;
    }

    // Set Featured Deal Banner from Database
    const featuredGame = cachedGames.find(g => g.is_featured == 1) || cachedGames[0];
    setFeaturedGame(featuredGame);

    filterGames();
  } catch (error) {
    console.error('Error fetching games from database, falling back to local cache:', error);
    const localCache = localStorage.getItem('larp_games_cache');
    cachedGames = localCache ? JSON.parse(localCache) : [];
    if (cachedGames.length > 0) setFeaturedGame(cachedGames[0]);
    filterGames();
  }
}

function setFeaturedGame(game) {
  if (!game) return;

  const heroImg = document.getElementById('heroImg');
  const heroTitle = document.getElementById('heroTitle');
  const heroPrice = document.getElementById('heroPrice');
  const heroDesc = document.getElementById('heroDesc');
  const heroDetailsBtn = document.getElementById('heroDetailsBtn');
  const heroBuyBtn = document.getElementById('heroBuyBtn');

  if (heroImg) {
    heroImg.src = game.img || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=1000&auto=format&fit=crop';
    heroImg.alt = game.title;
  }
  if (heroTitle) heroTitle.textContent = game.title;
  if (heroPrice) heroPrice.textContent = `RM ${parseFloat(game.price || 0).toFixed(2)}`;
  if (heroDesc) heroDesc.textContent = game.description || 'Explore epic worlds instantly with automated Steam CD key delivery.';

  if (heroDetailsBtn) {
    heroDetailsBtn.onclick = () => {
      const idx = cachedGames.findIndex(g => g.id === game.id);
      if (idx > -1) openDetailsModal(idx);
    };
  }

  if (heroBuyBtn) {
    heroBuyBtn.onclick = () => {
      localStorage.setItem('checkoutGame', JSON.stringify({
        title: game.title,
        price: game.price,
        image: game.img,
        qty: 1,
        platform: 'PC',
        region: 'GLOBAL'
      }));
      window.location.href = 'PaymentPage.html';
    };
  }
}

function filterGames() {
  const searchInput = document.getElementById('searchInput');
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
  
  const filtered = cachedGames.filter(game => {
    const matchesQuery = game.title.toLowerCase().includes(query);
    const gameGenre = (game.genre || '').toLowerCase();
    const matchesGenre = (currentGenreFilter === 'All') || (gameGenre === currentGenreFilter.toLowerCase());
    return matchesQuery && matchesGenre;
  });
  renderGamesList(filtered);
}

function renderGamesList(games) {
  const container = document.getElementById('sideGamesList');
  if (!container) return;

  if (games.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; width: 100%; padding: 40px; color: #a395c4;">
        <i class="fa-solid fa-gamepad" style="font-size: 2.5rem; margin-bottom: 10px;"></i>
        <p>No games found matching criteria.</p>
      </div>`;
    return;
  }

  const isAdmin = currentUserRole === 'admin';

  container.innerHTML = games.map(game => {
    const origIdx = cachedGames.findIndex(g => g.id === game.id || g.title === game.title);
    const inWishlist = isGameInWishlist(game.title);

    return `
      <div class="side-game-item">
        <div class="thumb-box">
          <img src="${game.img}" alt="${game.title}" onerror="this.src='https://via.placeholder.com/150'">
        </div>
        <div class="game-info">
          <h3>${game.title}</h3>
          <div style="font-size: 0.8rem; color: #a395c4;">Genre: ${game.genre || 'General'}</div>
          <div style="color: #fca7e9; font-weight: bold;">RM ${parseFloat(game.price).toFixed(2)}</div>
          
          <div style="display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap;">
            <button class="side-details-btn btn-open-details" data-index="${origIdx}">
              <i class="fa-solid fa-circle-info"></i> Details
            </button>
            <button class="btn-add-cart btn-trigger-cart" data-title="${escapeQuotes(game.title)}" data-price="${game.price}">
              <i class="fa-solid fa-cart-shopping"></i> Add to Cart
            </button>
            <button class="side-details-btn btn-buy-now" 
              style="background-color: #fca7e9; color: #120924;"
              data-name="${escapeQuotes(game.title)}"
              data-platform="${game.platform || 'PC'}"
              data-edition="${game.edition || 'Standard'}"
              data-region="${game.region || 'GLOBAL'}"
              data-price="${game.price}"
              data-img="${game.img || ''}">
              Buy Now
            </button>
            <button class="btn-wishlist-toggle ${inWishlist ? 'in-wishlist' : ''}" data-index="${origIdx}">
              <i class="${inWishlist ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
            </button>
            ${isAdmin ? `<button class="btn-edit" data-index="${origIdx}"><i class="fa-solid fa-pen-to-square"></i> Edit</button>` : ''}
          </div>
        </div>
      </div>`;
  }).join('');
}

function attachGlobalEventListeners() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.addEventListener('input', filterGames);

  const genreMenu = document.getElementById('genreDropdownMenu');
  if (genreMenu) {
    genreMenu.addEventListener('click', (e) => {
      if (e.target.dataset.genre) {
        currentGenreFilter = e.target.dataset.genre;
        document.getElementById('selectedGenreBtn').innerHTML = `Categories: ${currentGenreFilter} <i class="fa-solid fa-arrow-down-long"></i>`;
        filterGames();
      }
    });
  }

  const sideList = document.getElementById('sideGamesList');
  if (sideList) {
    sideList.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;

      if (btn.classList.contains('btn-buy-now')) {
        openCheckoutModal(btn);
      } else if (btn.classList.contains('btn-open-details')) {
        openDetailsModal(parseInt(btn.dataset.index));
      } else if (btn.classList.contains('btn-trigger-cart')) {
        selectedGame = { title: btn.dataset.title, price: parseFloat(btn.dataset.price) };
        openQuantityModal();
      } else if (btn.classList.contains('btn-wishlist-toggle')) {
        toggleWishlist(parseInt(btn.dataset.index));
      } else if (btn.classList.contains('btn-edit')) {
        openEditModal(parseInt(btn.dataset.index));
      }
    });
  }

  // Modal close listeners
  document.getElementById('closeCheckoutBtn')?.addEventListener('click', () => toggleModal('checkout-modal', false));
  document.getElementById('closeDetailsBtn')?.addEventListener('click', closeDetailsModal);
  document.getElementById('closeEditBtn')?.addEventListener('click', () => toggleModal('edit-modal', false));
  document.getElementById('closeQtyBtn')?.addEventListener('click', () => toggleModal('quantity-modal', false));
  document.getElementById('closeCartBtn')?.addEventListener('click', () => toggleModal('cart-view-modal', false));
  document.getElementById('cartHeaderBtn')?.addEventListener('click', openCartViewModal);

  // Quantity controls
  document.getElementById('qtyMinusBtn')?.addEventListener('click', () => changeQuantity(-1));
  document.getElementById('qtyPlusBtn')?.addEventListener('click', () => changeQuantity(1));
  document.getElementById('confirmQtyBtn')?.addEventListener('click', confirmAddToCart);

  // Forms
  document.getElementById('editGameForm')?.addEventListener('submit', saveGameEdit);
  document.getElementById('addReviewForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitReview();
  });
}

function openCheckoutModal(button) {
  if (!button) return;

  const game = {
    title: button.dataset.name || "Unknown Game",
    platform: button.dataset.platform || "PC",
    edition: button.dataset.edition || "Standard",
    region: button.dataset.region || "GLOBAL",
    price: parseFloat(button.dataset.price) || 0,
    qty: 1,
    image: button.dataset.img || ""
  };

  localStorage.setItem('checkoutGame', JSON.stringify(game));

  document.getElementById('product-name').textContent = game.title;
  document.getElementById('product-platform').textContent = game.platform;
  document.getElementById('product-edition').textContent = game.edition;
  document.getElementById('product-region').textContent = game.region;
  document.getElementById('product-qty').textContent = game.qty;
  document.getElementById('product-unit-price').textContent = game.price.toFixed(2);
  document.getElementById('product-cover').src = game.image;
  document.getElementById('checkoutGamePrice').textContent = `Total: RM ${game.price.toFixed(2)}`;

  toggleModal('checkout-modal', true);
}

function openDetailsModal(index) {
  selectedGameIndex = index;
  const game = cachedGames[index];
  if (!game) return;

  document.getElementById('detailsGameTitle').textContent = game.title;
  document.getElementById('detailsGameImg').src = game.img || 'https://via.placeholder.com/400x200';
  document.getElementById('detailsGameGenre').innerHTML = `<i class="fa-solid fa-tag"></i> ${game.genre || 'General'}`;
  document.getElementById('detailsGamePrice').textContent = `RM ${parseFloat(game.price).toFixed(2)}`;
  document.getElementById('detailsGameDesc').textContent = game.description || 'No description available.';

  const buyBtn = document.getElementById('detailsBuyNowBtn');
  buyBtn.dataset.name = game.title;
  buyBtn.dataset.platform = game.platform || 'PC';
  buyBtn.dataset.edition = game.edition || 'Standard';
  buyBtn.dataset.region = game.region || 'GLOBAL';
  buyBtn.dataset.price = game.price;
  buyBtn.dataset.img = game.img || '';

  buyBtn.onclick = function() {
    closeDetailsModal();
    openCheckoutModal(this);
  };

  renderGameReviews(game.reviews || []);
  toggleModal('details-modal', true);
}

function closeDetailsModal() {
  toggleModal('details-modal', false);
  selectedGameIndex = null;
}

function openEditModal(index) {
  const game = cachedGames[index];
  if (!game) return;

  document.getElementById('editGameIndex').value = index;
  document.getElementById('editTitle').value = game.title || '';
  document.getElementById('editPrice').value = game.price || 0;
  document.getElementById('editImg').value = game.img || '';
  document.getElementById('editGenre').value = game.genre || '';
  document.getElementById('editDescription').value = game.description || '';

  toggleModal('edit-modal', true);
}

async function saveGameEdit(e) {
  e.preventDefault();
  const index = document.getElementById('editGameIndex').value;
  const game = cachedGames[index];

  if (!game) return;

  const updatedData = {
    title: document.getElementById('editTitle').value,
    price: parseFloat(document.getElementById('editPrice').value) || 0,
    img: document.getElementById('editImg').value,
    genre: document.getElementById('editGenre').value,
    description: document.getElementById('editDescription').value
  };

  try {
    const response = await fetch(`${API_BASE}/games/${game.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedData)
    });

    const result = await response.json();
    if (result.success) {
      toggleModal('edit-modal', false);
      showToast("Game details saved successfully!");
      loadGamesCatalog(); // Reload from database to reflect changes
    } else {
      alert('Failed to save game changes: ' + result.message);
    }
  } catch (err) {
    console.error('Error saving game edit:', err);
    alert('Server connection error while saving.');
  }
}

function openQuantityModal() {
  if (!selectedGame) return;
  selectedQuantity = 1;
  document.getElementById('modalGameTitle').textContent = selectedGame.title;
  document.getElementById('quantity-val').textContent = selectedQuantity;
  toggleModal('quantity-modal', true);
}

function changeQuantity(amount) {
  selectedQuantity = Math.max(1, selectedQuantity + amount);
  document.getElementById('quantity-val').textContent = selectedQuantity;
}

function confirmAddToCart() {
  if (selectedQuantity > 0) {
    cartItemCount += selectedQuantity;
    updateCartBadge();
    showToast(`${selectedQuantity} item(s) added to cart!`);
  }
  toggleModal('quantity-modal', false);
}

function openCartViewModal() {
  renderCartItems();
  toggleModal('cart-view-modal', true);
}

function renderCartItems() {
  const container = document.getElementById('cart-items-container');
  if (!container) return;

  if (cartItemCount <= 0) {
    container.innerHTML = `<p class="empty-cart-msg">Your cart is currently empty.</p>`;
    return;
  }

  container.innerHTML = `
    <div class="cart-item-row">
      <div class="cart-item-details">
        <strong>${selectedGame ? selectedGame.title : 'Game Item'}</strong>
        <span>Qty: ${cartItemCount}</span>
      </div>
    </div>`;
}

function getWishlist() {
  return JSON.parse(localStorage.getItem('larp_wishlist')) || [];
}

function isGameInWishlist(gameTitle) {
  return getWishlist().some(item => item.title === gameTitle);
}

function toggleWishlist(originalIndex) {
  const game = cachedGames[originalIndex];
  if (!game) return;

  let wishlist = getWishlist();
  const existingIndex = wishlist.findIndex(item => item.title === game.title);

  if (existingIndex > -1) {
    wishlist.splice(existingIndex, 1);
    showToast(`Removed "${game.title}" from Wish List`);
  } else {
    wishlist.push({ title: game.title, price: game.price, genre: game.genre || 'General', img: game.img });
    showToast(`Saved "${game.title}" to Wish List!`);
  }

  localStorage.setItem('larp_wishlist', JSON.stringify(wishlist));
  updateWishlistBadge();
  filterGames();
}

function updateWishlistBadge() {
  const badge = document.getElementById('wishlist-count-badge');
  if (badge) badge.textContent = getWishlist().length;
}

function updateCartBadge() {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  badge.textContent = cartItemCount;
  badge.classList.toggle('active', cartItemCount > 0);
}

function renderGameReviews(reviews) {
  const container = document.getElementById('reviewsList');
  document.getElementById('reviewsCount').textContent = reviews.length;
  if (!container) return;

  if (reviews.length === 0) {
    container.innerHTML = `<p style="color: #a395c4; font-size: 0.85rem;">No reviews yet.</p>`;
    return;
  }

  container.innerHTML = reviews.map(rev => `
    <div class="review-item">
      <div class="review-header">
        <span class="review-author">${rev.user}</span>
        <span class="review-stars">${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}</span>
      </div>
      <div class="review-text">${rev.comment}</div>
    </div>`).join('');
}

function submitReview() {
  if (selectedGameIndex === null) return;
  const rating = parseInt(document.getElementById('reviewRating').value);
  const comment = document.getElementById('reviewText').value.trim();

  if (!comment) return alert("Please write a review comment.");

  const game = cachedGames[selectedGameIndex];
  if (!game.reviews) game.reviews = [];

  const rawUser = localStorage.getItem('currentUser');
  let activeUserName = 'Guest User';
  if (rawUser) {
    try {
      const u = JSON.parse(rawUser);
      activeUserName = u.full_name || u.name || activeUserName;
    } catch (e) {}
  } else {
    activeUserName = localStorage.getItem('user_name') || activeUserName;
  }

  game.reviews.push({
    user: activeUserName,
    rating, 
    comment,
    date: new Date().toLocaleDateString()
  });

  localStorage.setItem('larp_games_cache', JSON.stringify(cachedGames));

  document.getElementById('reviewText').value = '';
  renderGameReviews(game.reviews);
  showToast("Review submitted successfully!");
}   

function toggleModal(modalId, show) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.toggle('active', show);
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function escapeQuotes(str) {
  return str ? str.replace(/'/g, "\\'") : '';
}