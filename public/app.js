const state = {
  user: null,
  recipes: [],
  activeId: null,
  editingId: null,
  imageDraft: undefined,
  imageBusy: false,
  imageGeneration: 0,
  saving: false,
  query: '',
  toastTimer: null,
  authMode: 'login',
  resetToken: null,
};

const elements = {
  boot: document.querySelector('#boot-status'),
  landingView: document.querySelector('#landing-view'),
  authView: document.querySelector('#auth-view'),
  appView: document.querySelector('#app-view'),
  authBack: document.querySelector('#auth-back'),
  landingAuthButtons: document.querySelectorAll('[data-auth-mode]'),
  previewSearch: document.querySelector('#preview-search'),
  clearPreviewSearch: document.querySelector('#clear-preview-search'),
  previewStatus: document.querySelector('#preview-status'),
  previewField: document.querySelector('#landing-preview-field'),
  previewCards: document.querySelectorAll('.preview-shell'),
  previewButtons: document.querySelectorAll('[data-preview-recipe]'),
  previewEmpty: document.querySelector('#preview-empty'),
  showPhotoCredits: document.querySelector('#show-photo-credits'),
  photoCreditsDialog: document.querySelector('#photo-credits-dialog'),
  showLogin: document.querySelector('#show-login'),
  showRegister: document.querySelector('#show-register'),
  loginForm: document.querySelector('#login-form'),
  registerForm: document.querySelector('#register-form'),
  loginError: document.querySelector('#login-error'),
  registerError: document.querySelector('#register-error'),
  authIntro: document.querySelector('.auth-intro'),
  authSwitch: document.querySelector('.auth-switch'),
  showForgotPassword: document.querySelector('#show-forgot-password'),
  forgotForm: document.querySelector('#forgot-password-form'),
  forgotError: document.querySelector('#forgot-error'),
  forgotStatus: document.querySelector('#forgot-status'),
  resetPasswordForm: document.querySelector('#reset-password-form'),
  resetPasswordFields: document.querySelector('#reset-password-fields'),
  resetPasswordError: document.querySelector('#reset-password-error'),
  resetPasswordStatus: document.querySelector('#reset-password-status'),
  requestNewReset: document.querySelector('#request-new-reset'),
  passwordToggles: document.querySelectorAll('.password-toggle'),
  floatingInputs: document.querySelectorAll('.floating-field > input, .floating-field > textarea'),
  accountChip: document.querySelector('#account-chip'),
  accountName: document.querySelector('#account-name'),
  logout: document.querySelector('#logout'),
  field: document.querySelector('#recipe-field'),
  search: document.querySelector('#recipe-search'),
  clearSearch: document.querySelector('.clear-search'),
  resetSearch: document.querySelector('#reset-search'),
  status: document.querySelector('#search-status'),
  empty: document.querySelector('#empty-state'),
  emptyMessage: document.querySelector('#empty-message'),
  add: document.querySelector('#add-recipe'),
  detailDialog: document.querySelector('#detail-dialog'),
  detailEyebrow: document.querySelector('#detail-eyebrow'),
  detailTitle: document.querySelector('#detail-title'),
  detailContent: document.querySelector('#detail-content'),
  detailImage: document.querySelector('#detail-image'),
  openDetailImage: document.querySelector('#open-detail-image'),
  imageDialog: document.querySelector('#image-dialog'),
  imageDialogTitle: document.querySelector('#image-dialog-title'),
  fullImage: document.querySelector('#full-image'),
  edit: document.querySelector('#edit-recipe'),
  askDelete: document.querySelector('#ask-delete'),
  formDialog: document.querySelector('#form-dialog'),
  form: document.querySelector('#recipe-form'),
  formTitle: document.querySelector('#form-title'),
  formEyebrow: document.querySelector('#form-dialog .eyebrow'),
  titleInput: document.querySelector('#recipe-title'),
  contentInput: document.querySelector('#recipe-content'),
  imageInput: document.querySelector('#recipe-image'),
  imagePreview: document.querySelector('#recipe-image-preview'),
  chooseImage: document.querySelector('#choose-image'),
  removeImage: document.querySelector('#remove-image'),
  imageHint: document.querySelector('#image-hint'),
  imageError: document.querySelector('#image-error'),
  formError: document.querySelector('#form-error'),
  save: document.querySelector('#save-recipe'),
  deleteDialog: document.querySelector('#delete-dialog'),
  deleteName: document.querySelector('#delete-recipe-name'),
  confirmDelete: document.querySelector('#confirm-delete'),
  toast: document.querySelector('#toast'),
};

const fieldErrors = new Map();

const previewRecipes = {
  'chicken-pasta': {
    title: 'Krämig kycklingpasta',
    color: 'apricot',
    imageUrl: '/images/recipes/chicken-pasta.jpg',
    content: `4 portioner

Ingredienser
400 g pasta
500 g kycklingfilé
2 vitlöksklyftor
3 dl grädde
1 dl riven parmesan
Salt och peppar

Gör så här
Koka pastan. Stek kycklingen i bitar och låt vitlöken fräsa med på slutet. Häll över grädden och rör ner parmesan. Vänd ihop med pastan och smaka av med salt och peppar.`,
  },
  'garlic-pasta': {
    title: 'Vitlökspasta',
    color: 'sage',
    imageUrl: '/images/recipes/garlic-pasta.jpg',
    content: `2 portioner

Ingredienser
200 g spaghetti
4 vitlöksklyftor
½ dl olivolja
Chiliflakes
Persilja
Parmesan

Gör så här
Koka pastan al dente och spara lite pastavatten. Fräs tunt skivad vitlök och chili försiktigt i oljan. Vänd ner pastan, en skvätt pastavatten och persilja. Toppa med parmesan.`,
  },
  'tomato-soup': {
    title: 'Tomatsoppa',
    color: 'blush',
    imageUrl: '/images/recipes/tomato-soup.jpg',
    content: `4 portioner

Ingredienser
2 burkar krossade tomater
1 gul lök
2 vitlöksklyftor
5 dl grönsaksbuljong
1 dl grädde
Svartpeppar

Gör så här
Fräs hackad lök och vitlök mjukt. Tillsätt tomater och buljong och låt sjuda i 20 minuter. Mixa slät, rör ner grädden och smaka av med peppar.`,
  },
  'baked-salmon': {
    title: 'Ugnsbakad lax',
    color: 'sky',
    imageUrl: '/images/recipes/baked-salmon.jpg',
    content: `4 portioner

Ingredienser
600 g laxfilé
1 citron
1 knippe dill
800 g potatis
2 dl crème fraîche
Salt

Gör så här
Rosta potatisen i 225° tills den nästan är klar. Lägg in laxen, salta och baka vidare i cirka 15 minuter. Blanda crème fraîche med dill, citronskal och lite citronsaft.`,
  },
  pancakes: {
    title: 'Pannkakor',
    color: 'lilac',
    imageUrl: '/images/recipes/pancakes.jpg',
    content: `Cirka 10 pannkakor

Ingredienser
3 ägg
6 dl mjölk
2½ dl vetemjöl
½ tsk salt
Smör till stekning

Gör så här
Vispa mjölet med hälften av mjölken till en slät smet. Vispa ner resten av mjölken, äggen och saltet. Låt gärna vila i 10 minuter och stek sedan tunt i smör.`,
  },
  'chicken-curry': {
    title: 'Currygryta',
    color: 'butter',
    imageUrl: '/images/recipes/chicken-curry.jpg',
    content: `4 portioner

Ingredienser
500 g kyckling
2 msk curry
1 paprika
1 gul lök
4 dl kokosmjölk
Ris

Gör så här
Stek kycklingen i bitar. Tillsätt lök, paprika och curry och låt fräsa några minuter. Häll över kokosmjölken och sjud tills kycklingen är klar. Servera med ris.`,
  },
  'apple-pie': {
    title: 'Äppelpaj',
    color: 'sky',
    imageUrl: '/images/recipes/apple-pie.jpg',
    content: `6 portioner

Ingredienser
5 äpplen
1 tsk kanel
1 msk socker
125 g smör
2 dl havregryn
1½ dl vetemjöl
1 dl socker

Gör så här
Skiva äpplena och lägg dem i en form med kanel och socker. Nyp ihop smör, havregryn, mjöl och socker till ett smul. Strö över och grädda i 200° i cirka 25 minuter.`,
  },
  'fried-rice': {
    title: 'Fried rice',
    color: 'linen',
    imageUrl: '/images/recipes/fried-rice.jpg',
    content: `4 portioner

Ingredienser
6 dl kallt kokt ris
3 ägg
3 salladslökar
2 dl ärtor
3 msk soja
Valfria rester

Gör så här
Stek äggen hastigt och lägg åt sidan. Stek riset på hög värme tills det får lite färg. Tillsätt ärtor, salladslök och rester. Vänd ner äggen och smaka av med soja.`,
  },
};

function hash(value) {
  let result = 2166136261;
  for (const character of value) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function syncFloatingLabel(input) {
  input.closest('.floating-field')?.classList.toggle('is-filled', input.value.length > 0);
}

function syncFloatingLabels() {
  elements.floatingInputs.forEach(syncFloatingLabel);
}

function seeded(seed, minimum, maximum) {
  const normalized = (seed % 10_000) / 10_000;
  return minimum + normalized * (maximum - minimum);
}

function searchableText(recipe) {
  return `${recipe.title}\n${recipe.content}`.toLocaleLowerCase('sv-SE');
}

function filteredRecipes() {
  const query = state.query.trim().toLocaleLowerCase('sv-SE');
  return query ? state.recipes.filter((recipe) => searchableText(recipe).includes(query)) : state.recipes;
}

function appendCardPhoto(button) {
  const photo = document.createElement('span');
  photo.className = 'card-photo';
  photo.setAttribute('aria-hidden', 'true');
  const image = document.createElement('img');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.addEventListener('load', () => {
    if (image.getAttribute('src')) button.classList.add('has-image');
  });
  image.addEventListener('error', () => button.classList.remove('has-image'));
  const photoTitle = document.createElement('span');
  photoTitle.className = 'card-photo-title';
  photo.append(image, photoTitle);
  button.append(photo);
  return photo;
}

function updateCardPhoto(button, recipe) {
  const photo = button.querySelector('.card-photo') || appendCardPhoto(button);
  const image = photo.querySelector('img');
  photo.querySelector('.card-photo-title').textContent = recipe.title;
  photo.hidden = !recipe.imageUrl;
  if (recipe.imageUrl) {
    if (image.getAttribute('src') !== recipe.imageUrl) image.src = recipe.imageUrl;
    button.classList.toggle('has-image', image.complete && image.naturalWidth > 0);
  } else {
    image.removeAttribute('src');
    button.classList.remove('has-image');
  }
}

function initializePreviewCards() {
  elements.previewButtons.forEach((button) => {
    const recipe = previewRecipes[button.dataset.previewRecipe];
    button.querySelector('h3').textContent = recipe.title;
    button.setAttribute('aria-label', `Öppna exempelreceptet ${recipe.title}`);
    button.querySelector('p').textContent = recipe.content;
    button.closest('.preview-shell').dataset.previewSearch = searchableText(recipe);
    updateCardPhoto(button, { ...recipe, imageUrl: recipe.imageUrl.replace('.jpg', '-thumb.jpg') });
  });
}

function cardForRecipe(recipe) {
  const shell = document.createElement('div');
  const seed = hash(recipe.id);
  const width = Math.round(seeded(seed, 190, 232));
  const height = Math.round(seeded(seed >>> 3, 178, 218));
  const rotation = seeded(seed >>> 7, -3.7, 3.7).toFixed(2);
  const driftX = seeded(seed >>> 11, 4, 11).toFixed(1);
  const driftY = seeded(seed >>> 15, -8, 8).toFixed(1);
  const turn = seeded(seed >>> 19, 0.35, 1.05).toFixed(2);
  const duration = seeded(seed >>> 4, 15, 24).toFixed(1);

  shell.className = 'card-shell is-entering';
  shell.dataset.id = recipe.id;
  shell.style.setProperty('--card-width', `${width}px`);
  shell.style.setProperty('--card-height', `${height}px`);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = `recipe-card color-${recipe.color}`;
  button.setAttribute('aria-label', `Öppna receptet ${recipe.title}`);
  button.style.setProperty('--rotation', `${rotation}deg`);
  button.style.setProperty('--drift-x', `${driftX}px`);
  button.style.setProperty('--drift-y', `${driftY}px`);
  button.style.setProperty('--turn', `${turn}deg`);
  button.style.setProperty('--duration', `${duration}s`);
  button.style.setProperty('--delay', `-${(seed % 14).toFixed(1)}s`);

  const title = document.createElement('h2');
  const preview = document.createElement('p');
  button.append(title, preview);
  button.addEventListener('click', () => openDetail(recipe.id));
  shell.append(button);
  updateCard(shell, recipe);
  return shell;
}

function updateCard(shell, recipe) {
  const button = shell.querySelector('.recipe-card');
  button.className = `recipe-card color-${recipe.color}`;
  button.setAttribute('aria-label', `Öppna receptet ${recipe.title}`);
  shell.querySelector('h2').textContent = recipe.title;
  shell.querySelector('p').textContent = recipe.content.trim() ? recipe.content : 'En tom receptlapp';
  updateCardPhoto(button, recipe);
}

function renderRecipes({ introducedId = null } = {}) {
  const visible = filteredRecipes();
  const visibleIds = new Set(visible.map((recipe) => recipe.id));
  const existing = new Map(
    [...elements.field.querySelectorAll('.card-shell')].map((shell) => [shell.dataset.id, shell]),
  );

  for (const [id, shell] of existing) {
    if (visibleIds.has(id)) continue;
    shell.classList.add('is-leaving');
    window.setTimeout(() => {
      if (!filteredRecipes().some((recipe) => recipe.id === id)) shell.remove();
    }, 280);
  }

  for (const recipe of visible) {
    let shell = existing.get(recipe.id);
    if (!shell) {
      shell = cardForRecipe(recipe);
      elements.field.append(shell);
      window.requestAnimationFrame(() => shell.classList.remove('is-entering'));
    } else {
      shell.classList.remove('is-leaving');
      updateCard(shell, recipe);
    }
    if (recipe.id === introducedId) shell.classList.add('is-entering');
  }

  elements.empty.hidden = visible.length > 0;
  elements.emptyMessage.textContent = state.recipes.length === 0
    ? 'Här är det tomt än så länge. Lägg till din första receptlapp.'
    : 'Inga recept matchar din sökning.';
  elements.resetSearch.hidden = state.recipes.length === 0 || !state.query;
  elements.status.textContent = state.query
    ? `${visible.length} av ${state.recipes.length} recept visas`
    : `${state.recipes.length} ${state.recipes.length === 1 ? 'receptlapp' : 'receptlappar'}`;
  elements.status.classList.toggle('is-visible', Boolean(state.query));
  layoutCards();

  if (introducedId) {
    window.requestAnimationFrame(() => {
      elements.field.querySelector(`[data-id="${CSS.escape(introducedId)}"]`)?.classList.remove('is-entering');
    });
  }
}

function layoutCards() {
  const cards = filteredRecipes()
    .map((recipe) => elements.field.querySelector(`[data-id="${CSS.escape(recipe.id)}"]`))
    .filter(Boolean);
  const width = elements.field.clientWidth;
  const mobile = width < 560;
  const topPadding = mobile ? 8 : 10;
  let requiredHeight = window.innerHeight - (mobile ? 105 : 150);

  if (mobile) {
    let y = topPadding;
    cards.forEach((shell, index) => {
      const cardWidth = Math.min(282, width - 44);
      shell.style.setProperty('--card-width', `${cardWidth}px`);
      const seed = hash(shell.dataset.id);
      const offset = seeded(seed >>> 6, -18, 18);
      const x = Math.max(18, Math.min(width - cardWidth - 18, (width - cardWidth) / 2 + offset));
      shell.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      y += shell.offsetHeight + 25 + (index % 2) * 8;
    });
    requiredHeight = Math.max(requiredHeight, y + 90);
  } else {
    const sidePadding = Math.max(28, width * 0.025);
    const usableWidth = width - sidePadding * 2;
    const columns = Math.max(2, Math.min(5, Math.floor(usableWidth / 250)));
    const columnWidth = usableWidth / columns;
    const heights = Array(columns).fill(topPadding);

    cards.forEach((shell) => {
      const seed = hash(shell.dataset.id);
      const baseWidth = Math.round(seeded(seed, 190, 232));
      shell.style.setProperty('--card-width', `${baseWidth}px`);
      const column = heights.indexOf(Math.min(...heights));
      const maxJitter = Math.max(0, (columnWidth - baseWidth) * 0.34);
      const jitterX = seeded(seed >>> 5, -maxJitter, maxJitter);
      const jitterY = seeded(seed >>> 13, 4, 34);
      const x = sidePadding + column * columnWidth + (columnWidth - baseWidth) / 2 + jitterX;
      const y = heights[column] + jitterY;
      shell.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      heights[column] = y + shell.offsetHeight + seeded(seed >>> 17, 20, 42);
    });
    requiredHeight = Math.max(requiredHeight, Math.max(...heights, 0) + 90);
  }

  elements.field.style.height = `${requiredHeight}px`;
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json', ...options.headers } : options.headers,
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/auth/') && path !== '/api/session') {
      showLanding();
    }
    const error = new Error(body.message || 'Något gick fel.');
    error.status = response.status;
    throw error;
  }
  return body;
}

function resetPrivateState() {
  window.clearTimeout(state.toastTimer);
  state.user = null;
  state.recipes = [];
  state.activeId = null;
  state.editingId = null;
  resetImageDraft();
  setDetailImage(null);
  state.query = '';
  elements.search.value = '';
  syncFloatingLabel(elements.search);
  elements.field.querySelectorAll('.card-shell').forEach((card) => card.remove());
  elements.toast.classList.remove('is-visible');
  elements.toast.textContent = '';
  document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
  elements.appView.hidden = true;
  elements.add.hidden = true;
  elements.accountChip.hidden = true;
}

function showLanding() {
  resetPrivateState();
  clearFieldErrors();
  elements.previewSearch.value = '';
  syncFloatingLabel(elements.previewSearch);
  filterPreview();
  elements.boot.hidden = true;
  elements.authView.hidden = true;
  elements.landingView.hidden = false;
  window.scrollTo(0, 0);
}

function setAuthMode(mode) {
  state.authMode = mode;
  const login = mode === 'login';
  elements.loginForm.hidden = !login;
  elements.registerForm.hidden = mode !== 'register';
  elements.forgotForm.hidden = mode !== 'forgot';
  elements.resetPasswordForm.hidden = mode !== 'reset';
  elements.authSwitch.hidden = mode === 'forgot' || mode === 'reset';
  elements.authIntro.textContent = mode === 'forgot'
    ? 'Ange din e-postadress så skickar vi en länk där du kan välja ett nytt lösenord.'
    : mode === 'reset'
      ? 'Välj ett nytt lösenord för din receptsamling. Länken kan användas en gång och gäller i 30 minuter.'
      : 'Logga in eller skapa ett konto för att spara recept i din privata samling.';
  const backLabel = mode === 'forgot' || mode === 'reset' ? 'Till inloggningen' : 'Till startsidan';
  elements.authBack.setAttribute('aria-label', backLabel);
  elements.authBack.title = backLabel;
  elements.showLogin.classList.toggle('is-active', login);
  elements.showRegister.classList.toggle('is-active', mode === 'register');
  elements.showLogin.setAttribute('aria-pressed', String(login));
  elements.showRegister.setAttribute('aria-pressed', String(mode === 'register'));
  elements.loginError.hidden = true;
  elements.registerError.hidden = true;
  elements.forgotError.hidden = true;
  elements.forgotStatus.hidden = true;
  elements.resetPasswordError.hidden = true;
  elements.resetPasswordStatus.hidden = true;
  elements.resetPasswordForm.querySelector('h2').hidden = false;
  elements.requestNewReset.hidden = false;
  elements.resetPasswordFields.hidden = !state.resetToken;
  if (mode === 'reset' && !state.resetToken) {
    elements.resetPasswordError.textContent = 'Återställningslänken saknas eller är ogiltig. Begär en ny länk.';
    elements.resetPasswordError.hidden = false;
  }
  clearFieldErrors(elements.authView);
  window.requestAnimationFrame(() => {
    const focus = mode === 'forgot' ? elements.forgotForm.elements.email
      : mode === 'reset' ? (state.resetToken ? elements.resetPasswordForm.elements.password : elements.requestNewReset)
        : login ? elements.loginForm.elements.email : elements.registerForm.elements.name;
    focus.focus();
  });
}

function showAuth(mode = 'login') {
  if (mode !== 'reset') {
    state.resetToken = null;
    if (window.location.pathname === '/reset-password') history.replaceState(null, '', '/');
    elements.resetPasswordForm.reset();
  }
  resetPrivateState();
  elements.boot.hidden = true;
  elements.landingView.hidden = true;
  elements.authView.hidden = false;
  setAuthMode(mode);
}

async function showApp(user) {
  state.user = user;
  elements.boot.hidden = true;
  elements.landingView.hidden = true;
  elements.authView.hidden = true;
  elements.appView.hidden = false;
  elements.add.hidden = false;
  elements.accountChip.hidden = false;
  elements.accountName.textContent = user.name;
  await loadRecipes();
}

function filterPreview() {
  const query = elements.previewSearch.value.trim().toLocaleLowerCase('sv-SE');
  const visibleCards = [];
  elements.previewCards.forEach((shell) => {
    const matches = !query || shell.dataset.previewSearch.includes(query);
    shell.hidden = !matches;
    shell.style.removeProperty('top');
    shell.style.removeProperty('right');
    shell.style.removeProperty('left');
    shell.style.removeProperty('transform');
    if (matches) visibleCards.push(shell);
  });
  const visible = visibleCards.length;
  const filteringDesktop = Boolean(query) && window.innerWidth > 640;
  elements.previewField.classList.toggle('is-filtering', Boolean(query));
  elements.previewField.style.removeProperty('height');

  if (filteringDesktop && visible > 0) {
    const columns = Math.min(4, visible);
    const rows = Math.ceil(visible / columns);
    elements.previewField.style.height = `${Math.max(320, rows * 255 + 55)}px`;
    visibleCards.forEach((shell, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const itemsInRow = Math.min(columns, visible - row * columns);
      const position = ((column + 0.5) / itemsInRow) * 100;
      shell.style.left = `calc(${position}% - ${shell.offsetWidth / 2}px)`;
      shell.style.top = `${45 + row * 245 + (column % 2) * 22}px`;
      shell.style.right = 'auto';
    });
  }
  elements.clearPreviewSearch.hidden = !query;
  elements.previewEmpty.hidden = visible > 0;
  elements.previewStatus.textContent = query
    ? `${visible} av ${elements.previewCards.length} exempelrecept visas`
    : `${elements.previewCards.length} exempelrecept`;
  elements.previewStatus.classList.toggle('is-visible', Boolean(query));
}

async function loadRecipes() {
  try {
    state.recipes = await request('/api/recipes');
    renderRecipes();
  } catch (error) {
    if (error.status === 401) return;
    elements.status.textContent = 'Recepten kunde inte laddas.';
    elements.status.classList.add('is-visible');
    showToast(error.message);
  }
}

function clearFieldError(control) {
  const popover = fieldErrors.get(control);
  if (!popover) return;
  const descriptions = (control.getAttribute('aria-describedby') || '').split(/\s+/)
    .filter((id) => id && id !== popover.id);
  if (descriptions.length) control.setAttribute('aria-describedby', descriptions.join(' '));
  else control.removeAttribute('aria-describedby');
  control.removeAttribute('aria-invalid');
  popover.remove();
  fieldErrors.delete(control);
}

function clearFieldErrors(root = document) {
  for (const control of fieldErrors.keys()) {
    if (root.contains(control)) clearFieldError(control);
  }
}

function showFieldError(control, message) {
  clearFieldError(control);
  const anchor = control.closest('.floating-field, .image-picker-controls, .color-picker');
  anchor.classList.add('validation-anchor');
  const popover = document.createElement('p');
  popover.id = `${control.id || `${control.form.id}-${control.name}`}-error-popover`;
  popover.className = 'field-error-popover';
  popover.setAttribute('role', 'alert');
  popover.textContent = message;
  anchor.append(popover);
  control.setAttribute('aria-invalid', 'true');
  const descriptions = control.getAttribute('aria-describedby');
  control.setAttribute('aria-describedby', [descriptions, popover.id].filter(Boolean).join(' '));
  fieldErrors.set(control, popover);
  window.requestAnimationFrame(() => {
    if (!fieldErrors.has(control) || control.closest('[hidden]')) return;
    control.focus({ preventScroll: true });
    control.scrollIntoView({ block: 'center', inline: 'nearest' });
  });
}

function showFormError(form, errorElement, error) {
  errorElement.hidden = true;
  let control;
  if (form === elements.loginForm && error.status === 401) {
    control = form.elements.password;
  } else if (error.status === 400 || error.status === 409) {
    const fields = form === elements.form
      ? [
          [/namn/i, elements.titleInput],
          [/recepttext/i, elements.contentInput],
          [/bild/i, elements.chooseImage],
          [/färg/i, form.querySelector('input[name="color"]:checked')],
        ]
      : [
          [/bekräfta|matchar/i, form.elements.confirmPassword],
          [/e-post/i, form.elements.email],
          [/lösenord/i, form.elements.password],
          [/namn/i, form.elements.name],
        ];
    control = fields.find(([pattern]) => pattern.test(error.message))?.[1];
  }
  if (control) showFieldError(control, error.message);
  else {
    errorElement.textContent = error.message;
    errorElement.hidden = false;
  }
}

async function submitAuth(form, path, errorElement) {
  const submit = form.querySelector('button[type="submit"]');
  const originalLabel = submit.textContent;
  const payload = Object.fromEntries(new FormData(form));
  errorElement.hidden = true;
  clearFieldErrors(form);
  submit.disabled = true;
  submit.textContent = path.endsWith('register') ? 'Skapar konto…' : 'Loggar in…';
  try {
    const { user } = await request(path, { method: 'POST', body: JSON.stringify(payload) });
    form.reset();
    window.requestAnimationFrame(syncFloatingLabels);
    await showApp(user);
  } catch (error) {
    showFormError(form, errorElement, error);
  } finally {
    submit.disabled = false;
    submit.textContent = originalLabel;
  }
}

function recipeById(id) {
  return state.recipes.find((recipe) => recipe.id === id);
}

function openDetail(id) {
  const recipe = recipeById(id);
  if (!recipe) return;
  state.activeId = id;
  elements.detailEyebrow.textContent = 'Receptlapp';
  elements.detailTitle.textContent = recipe.title;
  setDetailImage(recipe.imageUrl, recipe.title);
  elements.detailContent.textContent = recipe.content;
  elements.detailContent.scrollTop = 0;
  elements.edit.hidden = false;
  elements.askDelete.hidden = false;
  elements.detailDialog.className = `paper-dialog detail-dialog color-${recipe.color}`;
  elements.detailDialog.showModal();
}

function openPreviewDetail(id) {
  const recipe = previewRecipes[id];
  if (!recipe) return;
  state.activeId = null;
  elements.detailEyebrow.textContent = 'Exempelrecept';
  elements.detailTitle.textContent = recipe.title;
  setDetailImage(recipe.imageUrl, recipe.title);
  elements.detailContent.textContent = recipe.content;
  elements.detailContent.scrollTop = 0;
  elements.edit.hidden = true;
  elements.askDelete.hidden = true;
  elements.detailDialog.className = `paper-dialog detail-dialog color-${recipe.color}`;
  elements.detailDialog.showModal();
}

function openForm(recipe = null) {
  state.editingId = recipe?.id || null;
  elements.form.reset();
  elements.formTitle.textContent = recipe ? 'Redigera recept' : 'Lägg till recept';
  elements.formEyebrow.textContent = recipe ? 'Justera receptlappen' : 'Ny receptlapp';
  elements.titleInput.value = recipe?.title || '';
  elements.contentInput.value = recipe?.content || '';
  resetImageDraft(recipe?.imageUrl);
  syncFloatingLabel(elements.titleInput);
  syncFloatingLabel(elements.contentInput);
  const selectedColor = recipe?.color || 'butter';
  elements.form.elements.color.value = selectedColor;
  elements.formError.hidden = true;
  elements.formDialog.showModal();
  elements.titleInput.focus();
}

function closeDialog(id) {
  if (id === 'form-dialog' && state.saving) return;
  document.getElementById(id)?.close();
}

function setDetailImage(source, title = '') {
  elements.openDetailImage.hidden = !source;
  elements.detailImage.hidden = !source;
  elements.detailImage.alt = source ? `Bild på ${title}` : '';
  if (source) elements.detailImage.src = source;
  else elements.detailImage.removeAttribute('src');
}

elements.detailImage.addEventListener('error', () => {
  elements.openDetailImage.hidden = true;
  elements.detailImage.hidden = true;
});

elements.openDetailImage.addEventListener('click', () => {
  const source = elements.detailImage.getAttribute('src');
  if (!source || !elements.detailDialog.open) return;
  elements.imageDialogTitle.textContent = `Bild på ${elements.detailTitle.textContent}`;
  elements.fullImage.alt = elements.detailImage.alt;
  elements.fullImage.src = source;
  elements.imageDialog.showModal();
});

elements.imageDialog.addEventListener('close', () => {
  elements.fullImage.removeAttribute('src');
  elements.fullImage.alt = '';
});

elements.detailDialog.addEventListener('close', () => {
  if (elements.imageDialog.open) elements.imageDialog.close();
});

function syncImageControls() {
  const disabled = state.imageBusy || state.saving;
  elements.chooseImage.disabled = disabled;
  elements.removeImage.disabled = disabled;
  elements.imageInput.disabled = disabled;
  elements.save.disabled = disabled;
  elements.form.querySelectorAll('input:not([type="file"]), textarea, [data-close]').forEach((control) => {
    control.disabled = state.saving;
  });
  elements.imageHint.textContent = state.imageBusy
    ? 'Förbereder bilden…'
    : 'Högst 20 MB. Bilden förminskas vid behov och sparas som komprimerad JPG.';
}

function setImagePreview(source) {
  elements.imagePreview.hidden = !source;
  if (source) elements.imagePreview.src = source;
  else elements.imagePreview.removeAttribute('src');
  elements.chooseImage.textContent = source ? 'Byt bild' : 'Lägg till bild';
  elements.removeImage.hidden = !source;
}

function resetImageDraft(source = null) {
  state.imageGeneration += 1;
  state.imageDraft = undefined;
  state.imageBusy = false;
  elements.imageInput.value = '';
  elements.imageError.hidden = true;
  clearFieldError(elements.chooseImage);
  setImagePreview(source);
  syncImageControls();
}

async function prepareRecipeImage(file) {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Välj en bildfil, till exempel JPG eller PNG.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Bilden får vara högst 20 MB. Välj en mindre bild.');
  }
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    try {
      await image.decode();
    } catch {
      throw new Error('Bilden kunde inte öppnas. Prova en JPG-, PNG- eller WebP-bild.');
    }
    if (!image.naturalWidth || !image.naturalHeight
      || image.naturalWidth * image.naturalHeight > 60_000_000) {
      throw new Error('Bilden är för stor. Välj en bild med lägre upplösning.');
    }
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Bilden kunde inte förberedas. Prova igen.');
    for (const maximumDimension of [1280, 960]) {
      const scale = Math.min(1, maximumDimension / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.84, 0.7, 0.56]) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.startsWith('data:image/jpeg;base64,')
          && (dataUrl.length - 'data:image/jpeg;base64,'.length) * 3 / 4 <= 512_000) {
          return dataUrl;
        }
      }
    }
    throw new Error('Bilden är för stor. Välj en mindre bild.');
  } finally {
    URL.revokeObjectURL(source);
  }
}

elements.chooseImage.addEventListener('click', () => elements.imageInput.click());
elements.removeImage.addEventListener('click', () => {
  state.imageDraft = null;
  elements.imageInput.value = '';
  elements.imageError.hidden = true;
  clearFieldError(elements.chooseImage);
  setImagePreview(null);
});
elements.imageInput.addEventListener('change', async () => {
  const file = elements.imageInput.files[0];
  elements.imageInput.value = '';
  if (!file) return;
  const generation = ++state.imageGeneration;
  state.imageBusy = true;
  elements.imageError.hidden = true;
  clearFieldError(elements.chooseImage);
  syncImageControls();
  try {
    const image = await prepareRecipeImage(file);
    if (generation !== state.imageGeneration) return;
    state.imageDraft = image;
    setImagePreview(image);
  } catch (error) {
    if (generation !== state.imageGeneration) return;
    showFieldError(elements.chooseImage, error.message);
  } finally {
    if (generation === state.imageGeneration) {
      state.imageBusy = false;
      syncImageControls();
    }
  }
});
elements.formDialog.addEventListener('close', () => {
  resetImageDraft();
  clearFieldErrors(elements.form);
});
elements.formDialog.addEventListener('cancel', (event) => {
  if (state.saving) event.preventDefault();
});

function showToast(message) {
  window.clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add('is-visible');
  state.toastTimer = window.setTimeout(() => elements.toast.classList.remove('is-visible'), 2600);
}

elements.search.addEventListener('input', () => {
  state.query = elements.search.value;
  elements.clearSearch.hidden = !state.query;
  renderRecipes();
});

function clearSearch() {
  elements.search.value = '';
  syncFloatingLabel(elements.search);
  state.query = '';
  elements.clearSearch.hidden = true;
  renderRecipes();
  elements.search.focus();
}

elements.clearSearch.addEventListener('click', clearSearch);
elements.resetSearch.addEventListener('click', clearSearch);
elements.add.addEventListener('click', () => openForm());
elements.showPhotoCredits.addEventListener('click', () => elements.photoCreditsDialog.showModal());
elements.previewSearch.addEventListener('input', filterPreview);
elements.previewButtons.forEach((button) => {
  button.addEventListener('click', () => openPreviewDetail(button.dataset.previewRecipe));
});
elements.clearPreviewSearch.addEventListener('click', () => {
  elements.previewSearch.value = '';
  syncFloatingLabel(elements.previewSearch);
  filterPreview();
  elements.previewSearch.focus();
});
elements.landingAuthButtons.forEach((button) => {
  button.addEventListener('click', () => showAuth(button.dataset.authMode));
});
elements.authBack.addEventListener('click', () => {
  if (state.authMode === 'forgot' || state.authMode === 'reset') showAuth('login');
  else showLanding();
});
elements.showForgotPassword.addEventListener('click', () => {
  elements.forgotForm.elements.email.value = elements.loginForm.elements.email.value;
  syncFloatingLabel(elements.forgotForm.elements.email);
  showAuth('forgot');
});
elements.showLogin.addEventListener('click', () => setAuthMode('login'));
elements.showRegister.addEventListener('click', () => setAuthMode('register'));
elements.floatingInputs.forEach((input) => {
  input.addEventListener('input', () => syncFloatingLabel(input));
  input.addEventListener('change', () => syncFloatingLabel(input));
});
document.addEventListener('reset', (event) => {
  clearFieldErrors(event.target);
  event.target.querySelectorAll('.password-toggle').forEach((button) => {
    const input = event.target.querySelector(`#${button.getAttribute('aria-controls')}`);
    input.type = 'password';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', 'Visa lösenord');
  });
  window.requestAnimationFrame(syncFloatingLabels);
});
document.addEventListener('input', (event) => clearFieldError(event.target));
document.addEventListener('change', (event) => {
  clearFieldError(event.target);
  if (event.target.name === 'color') {
    elements.form.querySelectorAll('[name="color"]').forEach(clearFieldError);
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') clearFieldErrors();
});
syncFloatingLabels();
elements.passwordToggles.forEach((button) => {
  button.addEventListener('click', () => {
    const input = document.querySelector(`#${button.getAttribute('aria-controls')}`);
    const showPassword = input.type === 'password';
    input.type = showPassword ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(showPassword));
    button.setAttribute('aria-label', showPassword ? 'Dölj lösenord' : 'Visa lösenord');
  });
});
elements.loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  submitAuth(elements.loginForm, '/api/auth/login', elements.loginError);
});
elements.registerForm.addEventListener('submit', (event) => {
  event.preventDefault();
  submitAuth(elements.registerForm, '/api/auth/register', elements.registerError);
});

elements.forgotForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = elements.forgotForm.querySelector('[type="submit"]');
  elements.forgotError.hidden = true;
  elements.forgotStatus.hidden = true;
  clearFieldErrors(elements.forgotForm);
  submit.disabled = true;
  submit.textContent = 'Skickar…';
  try {
    const result = await request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: elements.forgotForm.elements.email.value }),
    });
    elements.forgotStatus.textContent = result.message;
    elements.forgotStatus.hidden = false;
  } catch (error) {
    showFormError(elements.forgotForm, elements.forgotError, error);
  } finally {
    submit.disabled = false;
    submit.textContent = 'Skicka återställningslänk';
  }
});

elements.resetPasswordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state.resetToken || elements.resetPasswordFields.disabled) return;
  elements.resetPasswordError.hidden = true;
  clearFieldErrors(elements.resetPasswordForm);
  const submit = elements.resetPasswordForm.querySelector('[type="submit"]');
  elements.resetPasswordFields.disabled = true;
  submit.textContent = 'Sparar…';
  try {
    const result = await request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: state.resetToken,
        password: elements.resetPasswordForm.elements.password.value,
        confirmPassword: elements.resetPasswordForm.elements.confirmPassword.value,
      }),
    });
    state.resetToken = null;
    elements.resetPasswordForm.reset();
    elements.resetPasswordFields.hidden = true;
    elements.resetPasswordForm.querySelector('h2').hidden = true;
    elements.authIntro.textContent = 'Dina recept och bilder finns kvar. Du behöver logga in igen på dina enheter.';
    elements.requestNewReset.hidden = true;
    elements.resetPasswordStatus.textContent = result.message;
    elements.resetPasswordStatus.hidden = false;
    history.replaceState(null, '', '/');
  } catch (error) {
    showFormError(elements.resetPasswordForm, elements.resetPasswordError, error);
  } finally {
    elements.resetPasswordFields.disabled = false;
    submit.textContent = 'Spara nytt lösenord';
  }
});
elements.logout.addEventListener('click', async () => {
  elements.logout.disabled = true;
  try {
    await request('/api/auth/logout', { method: 'POST' });
  } finally {
    elements.logout.disabled = false;
    showLanding();
  }
});

elements.edit.addEventListener('click', () => {
  const recipe = recipeById(state.activeId);
  if (!recipe) return;
  elements.detailDialog.close();
  openForm(recipe);
});

elements.askDelete.addEventListener('click', () => {
  const recipe = recipeById(state.activeId);
  if (!recipe) return;
  elements.detailDialog.close();
  elements.deleteName.textContent = recipe.title;
  elements.deleteDialog.showModal();
});

elements.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state.imageBusy || state.saving) return;
  elements.formError.hidden = true;
  clearFieldErrors(elements.form);
  if (!elements.titleInput.value.trim()) {
    showFieldError(elements.titleInput, 'Ge receptet ett namn.');
    return;
  }

  const payload = {
    title: elements.titleInput.value,
    content: elements.contentInput.value,
    color: elements.form.elements.color.value,
    image: state.imageDraft,
  };
  const existingId = state.editingId;
  state.saving = true;
  syncImageControls();
  elements.save.textContent = 'Sparar…';
  elements.formError.hidden = true;

  try {
    const recipe = await request(existingId ? `/api/recipes/${encodeURIComponent(existingId)}` : '/api/recipes', {
      method: existingId ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    if (existingId) {
      state.recipes = state.recipes.map((item) => item.id === existingId ? recipe : item);
    } else {
      state.recipes.push(recipe);
    }
    elements.formDialog.close();
    renderRecipes({ introducedId: existingId ? null : recipe.id });
    showToast(existingId ? 'Receptet har uppdaterats.' : 'Receptet har sparats.');
  } catch (error) {
    showFormError(elements.form, elements.formError, error);
  } finally {
    state.saving = false;
    syncImageControls();
    elements.save.textContent = 'Spara recept';
  }
});

elements.confirmDelete.addEventListener('click', async () => {
  const recipe = recipeById(state.activeId);
  if (!recipe) return;
  elements.confirmDelete.disabled = true;
  elements.confirmDelete.textContent = 'Tar bort…';
  try {
    await request(`/api/recipes/${encodeURIComponent(recipe.id)}`, { method: 'DELETE' });
    state.recipes = state.recipes.filter((item) => item.id !== recipe.id);
    state.activeId = null;
    elements.deleteDialog.close();
    renderRecipes();
    showToast('Receptet har tagits bort.');
  } catch (error) {
    showToast(error.message);
  } finally {
    elements.confirmDelete.disabled = false;
    elements.confirmDelete.textContent = 'Ta bort';
  }
});

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => closeDialog(button.dataset.close));
});

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog(dialog.id);
  });
});

let resizeTimer;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    layoutCards();
    filterPreview();
  }, 100);
});

async function initialize() {
  if (openPasswordReset()) return;
  try {
    const { user } = await request('/api/session');
    await showApp(user);
  } catch {
    showLanding();
  }
}

function openPasswordReset() {
  if (window.location.pathname !== '/reset-password') return false;
  elements.resetPasswordForm.reset();
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
  state.resetToken = /^[A-Za-z0-9_-]{43}$/.test(token || '') ? token : null;
  // Fragments never reach the server; also remove the token from browser history.
  history.replaceState(null, '', '/reset-password');
  showAuth('reset');
  return true;
}

window.addEventListener('hashchange', openPasswordReset);

initializePreviewCards();
initialize();
