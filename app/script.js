// 1. Get existing games from LocalStorage or initialize an empty list
function getPurchasedGames() {
  const games = localStorage.getItem('purchasedGames');
  return games ? JSON.parse(games) : [];
}

// 2. Call this function from ANY Store / Buy page
function buyGame(title, imgUrl) {
  const games = getPurchasedGames();

  // Check if game is already owned
  const alreadyOwned = games.some(game => game.title === title);
  if (alreadyOwned) {
    alert(`${title} is already in your library!`);
    return;
  }

  // Add new game to list and save to browser memory
  games.push({ title, imgUrl });
  localStorage.setItem('purchasedGames', JSON.stringify(games));

  alert(`${title} has been added to your Library!`);
  
  // Refresh view if you buy while on the library page
  renderAllLibraries();
}

// 3. Render games automatically across both Main Grid & Overlay Dropdown
function renderAllLibraries() {
  const games = getPurchasedGames();

  // Render Main Library Grid
  const mainSlots = document.querySelectorAll('.main-library-grid .game-slot');
  if (mainSlots.length > 0) {
    mainSlots.forEach((slot, index) => {
      if (games[index]) {
        slot.innerHTML = `
          <div class="game-card">
            <img src="${games[index].imgUrl}" alt="${games[index].title}">
            <div class="game-title">${games[index].title}</div>
          </div>
        `;
        slot.classList.add('is-visible');
      } else {
        slot.innerHTML = '';
        slot.classList.remove('is-visible');
      }
    });
  }

  // Render Overlay Dropdown Grid
  const dropdownSlots = document.querySelectorAll('.dropdown-grid .game-slot');
  if (dropdownSlots.length > 0) {
    dropdownSlots.forEach((slot, index) => {
      if (games[index]) {
        slot.innerHTML = `
          <div class="placeholder-item">
            <div class="placeholder-box">
              <img src="${games[index].imgUrl}" alt="${games[index].title}">
            </div>
            <span class="placeholder-text">${games[index].title}</span>
          </div>
        `;
        slot.classList.add('is-visible');
      } else {
        slot.innerHTML = '';
        slot.classList.remove('is-visible');
      }
    });
  }
}

// 4. Auto-render when the page finishes loading
document.addEventListener('DOMContentLoaded', () => {
  renderAllLibraries();

  // Ribbon Bookmark Toggle Handler
  const ribbonBtn = document.getElementById('ribbonToggle');
  const overlay = document.getElementById('placeholderOverlay');
  if (ribbonBtn && overlay) {
    ribbonBtn.addEventListener('click', () => {
      overlay.classList.toggle('active');
    });
  }
});