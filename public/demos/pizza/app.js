import { catalog, cleanSelection, defaultSelection, money, orderErrors, pricePizza } from './builder.js';

const priceText = (amount) => `${money(amount)} تومان`;

function selectionSummary(selection) {
  const size = catalog.sizes.find((item) => item.id === selection.size);
  const dough = catalog.doughs.find((item) => item.id === selection.dough);
  const sauce = catalog.sauces.find((item) => item.id === selection.sauce);
  const cheese = catalog.cheeses.find((item) => item.id === selection.cheese);
  const toppings = selection.toppings.map((id) => catalog.toppings.find((item) => item.id === id).label);
  return {
    size,
    dough,
    sauce,
    cheese,
    toppings,
    text: `پیتزای ${size.label}، خمیر ${dough.label}، سس ${sauce.label}، ${cheese.id === 'none' ? 'بدون پنیر' : `پنیر ${cheese.label}`}${toppings.length ? `، با ${toppings.join(' و ')}` : '، بدون مواد اضافه'}`,
  };
}

function setMoney(element, amount) {
  const unit = document.createElement('small');
  unit.textContent = 'تومان';
  element.replaceChildren(document.createTextNode(money(amount)), unit);
}

export function mountPizza() {
  const form = document.querySelector('#pizza-form');
  const dialog = document.querySelector('#order-dialog');
  const customerForm = document.querySelector('#customer-form');
  const nameInput = document.querySelector('#customer-name');
  const phoneInput = document.querySelector('#customer-phone');
  const views = {
    customer: document.querySelector('#customer-view'),
    review: document.querySelector('#review-view'),
    success: document.querySelector('#success-view'),
  };
  const titles = { customer: 'order-title', review: 'review-title', success: 'success-title' };
  let state = defaultSelection();
  let view = '';
  let opener = null;
  let customerData = {};
  let snapshot = null;
  let disposed = false;
  let sceneController = null;

  const query = (selector) => document.querySelector(selector);
  const queryAll = (selector) => [...document.querySelectorAll(selector)];
  const poster = query('#pizza-poster');

  function useFallback() {
    if (!disposed) query('#pizza-art').dataset.scene = 'fallback';
  }

  function posterFailed() {
    if (query('#pizza-art').dataset.scene !== 'ready') useFallback();
  }

  function sceneFailed() {
    if (disposed) return;
    sceneController?.setPaused(true);
    useFallback();
  }

  async function loadScene() {
    if (globalThis.__PIZZA_NO_SCENE__) {
      useFallback();
      return;
    }
    try {
      const { mountPizzaScene } = await import('./assets/pizza-scene.js');
      if (disposed) return;
      sceneController = mountPizzaScene({
        container: query('#pizza-art'),
        canvas: query('#pizza-canvas'),
        selection: state,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onError: sceneFailed,
      });
      sceneController.update(state);
      query('#pizza-art').dataset.scene = 'ready';
    } catch {
      sceneFailed();
    }
  }

  function syncControls() {
    for (const group of ['size', 'dough', 'sauce', 'cheese']) {
      queryAll(`input[name="${group}"]`).forEach((input) => { input.checked = input.value === state[group]; });
    }
    queryAll('input[name="toppings"]').forEach((input) => { input.checked = state.toppings.includes(input.value); });
    query('#quantity-value').textContent = money(state.quantity);
    query('#quantity-minus').disabled = state.quantity <= 1;
    query('#quantity-plus').disabled = state.quantity >= 6;
  }

  function renderPriceLines(target, pricing) {
    const fragment = document.createDocumentFragment();
    for (const line of pricing.lines) {
      const item = document.createElement('li');
      if (!line.amount) item.className = 'is-free';
      const label = document.createElement('span');
      const amount = document.createElement('span');
      label.textContent = line.label;
      amount.textContent = line.amount ? `${line.id === 'size' ? '' : '+'}${money(line.amount)}` : 'بدون هزینه';
      item.append(label, amount);
      fragment.appendChild(item);
    }
    target.replaceChildren(fragment);
  }

  function renderDialogPreview() {
    const pricing = pricePizza(state);
    const preview = query('#dialog-order-preview');
    const label = document.createElement('span');
    const total = document.createElement('strong');
    label.textContent = `${money(state.quantity)} × ${selectionSummary(state).text}`;
    total.textContent = priceText(pricing.total);
    preview.replaceChildren(label, total);
  }

  function render() {
    syncControls();
    const summary = selectionSummary(state);
    const pricing = pricePizza(state);
    const art = query('#pizza-art');
    art.dataset.size = state.size;
    art.dataset.dough = state.dough;
    art.dataset.sauce = state.sauce;
    art.dataset.cheese = state.cheese;
    query('#dough-layer > circle:first-child').setAttribute('r', state.dough === 'thin' ? '194' : '207');
    query('#dough-layer > circle:nth-child(2)').setAttribute('r', state.dough === 'thin' ? '185' : '195');
    query('#stuffed-crust').toggleAttribute('hidden', state.dough !== 'stuffed');
    query('#sauce-layer').setAttribute('fill', `url(#${state.sauce}-fill)`);
    query('#cheese-layer').toggleAttribute('hidden', state.cheese === 'none');
    query('#cheese-blend-layer').toggleAttribute('hidden', state.cheese !== 'blend');
    for (const topping of catalog.toppings) {
      query(`#topping-${topping.id}`).toggleAttribute('hidden', !state.toppings.includes(topping.id));
    }
    query('#preview-size').textContent = summary.size.detail;
    query('#preview-dough').textContent = `خمیر ${summary.dough.label}`;
    query('#preview-toppings').textContent = summary.toppings.length ? summary.toppings.join('، ') : 'بدون مواد اضافه';
    query('#pizza-art-title').textContent = `پیتزای ${summary.size.label} با ${summary.toppings.length ? summary.toppings.join(' و ') : 'مواد انتخابی'}`;
    query('#pizza-art-description').textContent = summary.text;
    query('#pizza-description').textContent = summary.text;
    query('#summary-count').textContent = `${money(state.quantity)} عدد`;
    renderPriceLines(query('#price-lines'), pricing);
    setMoney(query('#unit-total'), pricing.unit);
    setMoney(query('#order-total'), pricing.total);
    setMoney(query('#mobile-total'), pricing.total);
    renderDialogPreview();
    sceneController?.update(state);
  }

  function readFormSelection() {
    const data = new FormData(form);
    return cleanSelection({
      size: data.get('size'),
      dough: data.get('dough'),
      sauce: data.get('sauce'),
      cheese: data.get('cheese'),
      toppings: data.getAll('toppings'),
      quantity: state.quantity,
    });
  }

  function showView(nextView, focus = true) {
    view = nextView;
    for (const [name, element] of Object.entries(views)) element.hidden = name !== nextView;
    dialog.setAttribute('aria-labelledby', titles[nextView]);
    if (!focus) return;
    if (nextView === 'customer') nameInput.focus({ preventScroll: true });
    if (nextView === 'review') {
      const title = query('#review-title');
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    if (nextView === 'success') query('#success-view [data-close-dialog]').focus({ preventScroll: true });
  }

  function clearErrors() {
    for (const input of [nameInput, phoneInput]) {
      input.removeAttribute('aria-invalid');
      query(`#${input.id}-error`).textContent = '';
    }
  }

  function openOrder() {
    if (dialog.open || disposed) return;
    opener = document.activeElement;
    customerData = {};
    clearErrors();
    customerForm.reset();
    syncControls();
    renderDialogPreview();
    sceneController?.setPaused(true);
    dialog.showModal();
    showView('customer');
  }

  function closeOrder() {
    if (!dialog.open) return;
    dialog.close();
  }

  function dialogClosed() {
    view = '';
    snapshot = null;
    customerData = {};
    customerForm.reset();
    clearErrors();
    showView('customer', false);
    sceneController?.setPaused(false);
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  function renderReview() {
    const summary = selectionSummary(snapshot.selection);
    const lines = query('#review-lines');
    const fragment = document.createDocumentFragment();
    const choices = [
      `${summary.size.label} · ${summary.size.detail}`,
      `خمیر ${summary.dough.label}`,
      `سس ${summary.sauce.label}`,
      summary.cheese.id === 'none' ? 'بدون پنیر' : `پنیر ${summary.cheese.label}`,
      summary.toppings.length ? summary.toppings.join('، ') : 'بدون مواد اضافه',
      `تعداد: ${money(snapshot.selection.quantity)}`,
    ];
    for (const choice of choices) {
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = choice;
      item.appendChild(label);
      fragment.appendChild(item);
    }
    for (const line of snapshot.pricing.lines.filter((item) => item.amount && item.id !== 'size')) {
      const item = document.createElement('li');
      const label = document.createElement('span');
      const amount = document.createElement('span');
      label.textContent = line.label;
      amount.textContent = `+${money(line.amount)} تومان`;
      item.append(label, amount);
      fragment.appendChild(item);
    }
    lines.replaceChildren(fragment);
    query('#review-contact').textContent = `${customerData.name} · ${customerData.phone}`;
    query('#review-total').textContent = priceText(snapshot.pricing.total);
  }

  function submitCustomer(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(customerForm));
    const errors = orderErrors(data);
    for (const input of [nameInput, phoneInput]) {
      input.setAttribute('aria-invalid', String(Boolean(errors[input.name])));
      query(`#${input.id}-error`).textContent = errors[input.name] || '';
    }
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      customerForm.elements[firstInvalid].focus();
      return;
    }
    customerData = { name: data.name.trim().replace(/\s+/g, ' '), phone: data.phone.trim() };
    snapshot = { selection: cleanSelection(state), pricing: pricePizza(state) };
    renderReview();
    showView('review');
  }

  function editOrder() {
    if (view !== 'review') return;
    nameInput.value = customerData.name;
    phoneInput.value = customerData.phone;
    showView('customer');
  }

  function confirmOrder() {
    if (view !== 'review' || !snapshot) return;
    const summary = selectionSummary(snapshot.selection);
    query('#receipt-pizza').textContent = `${money(snapshot.selection.quantity)} × ${summary.text}`;
    query('#receipt-total').textContent = priceText(snapshot.pricing.total);
    customerData = {};
    showView('success');
  }

  function changeSelection(event) {
    if (!event.target.matches('input[name="size"],input[name="dough"],input[name="sauce"],input[name="cheese"],input[name="toppings"]')) return;
    state = readFormSelection();
    render();
  }

  function changeQuantity(event) {
    const button = event.target.closest('[data-quantity]');
    if (!button) return;
    state = cleanSelection({ ...state, quantity: state.quantity + Number(button.dataset.quantity) });
    render();
  }

  function openFromButton(event) {
    const button = event.target.closest('[data-open-order]');
    if (button) openOrder();
  }

  form.addEventListener('change', changeSelection);
  form.addEventListener('click', changeQuantity);
  query('#order-button').addEventListener('click', openOrder);
  queryAll('[data-open-order]').forEach((button) => button.addEventListener('click', openFromButton));
  query('#dialog-close').addEventListener('click', closeOrder);
  query('#success-view [data-close-dialog]').addEventListener('click', closeOrder);
  customerForm.addEventListener('submit', submitCustomer);
  query('#edit-order').addEventListener('click', editOrder);
  query('#confirm-order').addEventListener('click', confirmOrder);
  dialog.addEventListener('close', dialogClosed);
  poster.addEventListener('error', posterFailed);
  render();
  if (poster.complete && !poster.naturalWidth) posterFailed();
  loadScene();

  return {
    getState: () => ({ selection: cleanSelection(state), view, snapshot }),
    openOrder,
    closeOrder,
    dispose() {
      disposed = true;
      sceneController?.dispose();
      sceneController = null;
      poster.removeEventListener('error', posterFailed);
      form.removeEventListener('change', changeSelection);
      form.removeEventListener('click', changeQuantity);
      query('#order-button').removeEventListener('click', openOrder);
      queryAll('[data-open-order]').forEach((button) => button.removeEventListener('click', openFromButton));
      query('#dialog-close').removeEventListener('click', closeOrder);
      query('#success-view [data-close-dialog]').removeEventListener('click', closeOrder);
      customerForm.removeEventListener('submit', submitCustomer);
      query('#edit-order').removeEventListener('click', editOrder);
      query('#confirm-order').removeEventListener('click', confirmOrder);
      dialog.removeEventListener('close', dialogClosed);
    },
  };
}

if (typeof document !== 'undefined' && document.body?.dataset.demo === 'pizza' && !globalThis.__PIZZA_NO_AUTOBOOT__) mountPizza();
