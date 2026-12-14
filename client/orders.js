'use strict';

(() => {
  const auth = window.foodwellAuth;
  if (!auth) return;

  const workspace = document.getElementById('order-workspace');
  const accessNotice = document.getElementById('order-access');
  const message = document.getElementById('order-message');
  const form = document.getElementById('find-order-form');
  const orderNumber = document.getElementById('order-number');
  const findButton = document.getElementById('find-order');
  const result = document.getElementById('order-result');
  const heading = document.getElementById('order-heading');
  const statusText = document.getElementById('order-status');
  const cancelButton = document.getElementById('cancel-order');
  const cancelDialog = document.getElementById('cancel-order-dialog');
  const cancelHeading = document.getElementById('cancel-order-heading');
  const confirmButton = document.getElementById('confirm-cancellation');
  let currentOrderId = null;
  let busy = false;

  function canManageOrders() {
    return ['staff', 'admin'].includes(auth.customer()?.role);
  }

  function showMessage(text = '', error = false) {
    message.textContent = text;
    message.classList.toggle('error', error);
    message.hidden = !text;
  }

  function showOrder(id, status) {
    currentOrderId = id;
    result.hidden = false;
    heading.textContent = `Order #${id}`;
    statusText.textContent = status.replace(/_/g, ' ');
    cancelButton.hidden = !['pending', 'packed'].includes(status);
  }

  function clearOrder() {
    if (cancelDialog.open) cancelDialog.close();
    currentOrderId = null;
    result.hidden = true;
    cancelButton.hidden = true;
  }

  function updateAccess() {
    const allowed = canManageOrders();
    workspace.hidden = !allowed;
    accessNotice.hidden = allowed;
    if (!allowed) {
      clearOrder();
      showMessage();
    }
  }

  function setBusy(value) {
    busy = value;
    orderNumber.disabled = value;
    findButton.disabled = value;
    cancelButton.disabled = value;
  }

  async function request(path, options = {}) {
    const url = auth.base() + path;
    const headers = { Accept: 'application/json', ...auth.headers(url), ...options.headers };
    const response = await fetch(url, { ...options, headers }).catch(() => {
      throw new Error('Could not reach the order API.');
    });
    auth.checkResponse(response, headers.Authorization);
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error?.message || `Order request failed (HTTP ${response.status}).`);
    if (!data) throw new Error('The order API returned an invalid response.');
    return data;
  }

  orderNumber.addEventListener('input', () => {
    clearOrder();
    showMessage();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !canManageOrders()) return;
    clearOrder();
    const number = orderNumber.value.trim();
    const id = Number(number);
    if (!/^\d+$/.test(number) || id < 1 || id > 4294967295) {
      showMessage('Enter a valid order number.', true);
      return;
    }

    const actor = auth.customer();
    setBusy(true);
    showMessage('Looking up order…');
    try {
      // The order lifecycle has at most four events, returned oldest first.
      const history = await request(`/orders/${id}/status-events`);
      if (auth.customer() !== actor) return;
      const lastEvent = history.data?.[history.data.length - 1];
      if (!lastEvent?.newStatus) {
        showMessage('No status history is available for this order.', true);
        return;
      }
      showOrder(id, lastEvent.newStatus);
      showMessage();
    } catch (error) {
      if (auth.customer() === actor) showMessage(error.message, true);
    } finally {
      setBusy(false);
    }
  });

  cancelButton.addEventListener('click', () => {
    if (busy || !canManageOrders() || currentOrderId === null || cancelButton.hidden) return;
    cancelHeading.textContent = `Cancel order #${currentOrderId}?`;
    cancelDialog.showModal();
    cancelDialog.scrollIntoView({ block: 'center' });
  });

  confirmButton.addEventListener('click', async () => {
    if (!cancelDialog.open || busy || !canManageOrders() || currentOrderId === null || cancelButton.hidden) return;
    const id = currentOrderId;
    cancelDialog.close();

    const actor = auth.customer();
    setBusy(true);
    showMessage('Cancelling order…');
    try {
      const order = await request(`/orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      if (auth.customer() !== actor) return;
      showOrder(id, order.status);
      showMessage(`Order #${id} was cancelled.`);
    } catch (error) {
      if (auth.customer() === actor) {
        clearOrder();
        showMessage(`${error.message} Look up the order again to check its status.`, true);
      }
    } finally {
      setBusy(false);
    }
  });

  window.addEventListener('foodwell-auth-change', updateAccess);
  updateAccess();
})();
