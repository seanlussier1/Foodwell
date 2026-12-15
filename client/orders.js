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
  // Order list (the panel above the lookup).
  const listPanel = document.getElementById('order-list-panel');
  const listFilter = document.getElementById('order-filter');
  const listMessage = document.getElementById('order-list-message');
  const listRows = document.getElementById('order-rows');
  const refreshButton = document.getElementById('refresh-orders');
  const previousButton = document.getElementById('orders-previous');
  const nextButton = document.getElementById('orders-next');
  const pageLabel = document.getElementById('orders-page');
  // Manual status change (inside the order panel).
  const statusChange = document.getElementById('status-change');
  const nextStatus = document.getElementById('next-status');
  const updateStatusButton = document.getElementById('update-status');
  // The forward step allowed from each status. This mirrors TRANSITIONS in
  // OrderRepository.php; cancelling has its own button, so it is left out here.
  // The server still checks every change, so this list only decides what to offer.
  const NEXT_STATUS = {
    pending: ['packed'],
    packed: ['out_for_delivery'],
    out_for_delivery: ['delivered'],
  };
  const LIST_LIMIT = 10;
  let listPage = 1;
  let listRequest = 0; // counts list requests so an older, slower answer can't overwrite a newer one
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

    // Offer only the next allowed step; delivered and cancelled orders have none.
    const choices = NEXT_STATUS[status] || [];
    nextStatus.replaceChildren(...choices.map(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value.replace(/_/g, ' ');
      return option;
    }));
    statusChange.hidden = choices.length === 0;
  }

  function clearOrder() {
    if (cancelDialog.open) cancelDialog.close();
    currentOrderId = null;
    result.hidden = true;
    cancelButton.hidden = true;
    statusChange.hidden = true;
  }

  function updateAccess() {
    const allowed = canManageOrders();
    workspace.hidden = !allowed;
    listPanel.hidden = !allowed;
    accessNotice.hidden = allowed;
    if (!allowed) {
      clearOrder();
      showMessage();
      listRows.replaceChildren();
      listRequest++; // ignore any list answer still on its way for the old account
    } else {
      loadOrders(1);
    }
  }

  function showListMessage(text = '', error = false) {
    listMessage.textContent = text;
    listMessage.classList.toggle('error', error);
    listMessage.hidden = !text;
  }

  // Builds a table cell. textContent (never innerHTML) is used on purpose:
  // customer names come from users, so they must be shown as plain text.
  function cell(text, className) {
    const td = document.createElement('td');
    td.textContent = text;
    if (className) td.className = className;
    return td;
  }

  // Fills the order list from GET /orders for the chosen filter and page.
  async function loadOrders(page = listPage) {
    if (!canManageOrders()) return;
    const requestNumber = ++listRequest;
    const actor = auth.customer();
    const query = new URLSearchParams({ page: String(page), limit: String(LIST_LIMIT) });
    if (listFilter.value) query.set('status', listFilter.value);

    refreshButton.disabled = true;
    previousButton.disabled = true;
    nextButton.disabled = true;
    showListMessage('Loading orders…');
    try {
      const result = await request(`/orders?${query}`);
      // A newer request started, or someone else signed in: drop this answer.
      if (requestNumber !== listRequest || auth.customer() !== actor) return;

      // The last order on this page was just cancelled away: step back a page.
      if (result.data.length === 0 && page > 1) {
        loadOrders(page - 1);
        return;
      }
      listPage = result.meta.page;
      const rows = result.data.map(order => {
        const row = document.createElement('tr');
        const customer = cell('');
        const name = document.createElement('span');
        name.className = 'customer-name';
        name.textContent = order.customerName;
        const email = document.createElement('span');
        email.className = 'customer-email';
        email.textContent = order.customerEmail;
        customer.append(name, email);

        const status = cell('');
        const pill = document.createElement('span');
        pill.className = 'status-pill' + (['delivered', 'cancelled'].includes(order.status) ? ' inactive' : '');
        pill.textContent = order.status.replace(/_/g, ' ');
        status.append(pill);

        // "Open" puts the number into the lookup form below and looks it up,
        // so staff can cancel it with the existing button.
        const actions = cell('');
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'secondary';
        open.textContent = 'Open';
        open.addEventListener('click', () => {
          orderNumber.value = String(order.id);
          clearOrder();
          form.requestSubmit();
          workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        actions.append(open);

        row.append(
          cell(`#${order.id}`),
          customer,
          cell(order.createdAt),
          cell(String(order.itemCount)),
          cell(`$${order.total.toFixed(2)}`),
          status,
          actions,
        );
        return row;
      });
      listRows.replaceChildren(...rows);

      const { total, totalPages } = result.meta;
      pageLabel.textContent = total === 0 ? '' : `Page ${listPage} of ${totalPages} · ${total} order${total === 1 ? '' : 's'}`;
      previousButton.disabled = listPage <= 1;
      nextButton.disabled = listPage >= totalPages;
      showListMessage(total === 0 ? 'No orders match this filter.' : '');
    } catch (error) {
      if (requestNumber === listRequest && auth.customer() === actor) {
        listRows.replaceChildren();
        pageLabel.textContent = '';
        showListMessage(error.message, true);
      }
    } finally {
      if (requestNumber === listRequest) refreshButton.disabled = false;
    }
  }

  listFilter.addEventListener('change', () => loadOrders(1));
  refreshButton.addEventListener('click', () => loadOrders(listPage));
  previousButton.addEventListener('click', () => loadOrders(listPage - 1));
  nextButton.addEventListener('click', () => loadOrders(listPage + 1));

  function setBusy(value) {
    busy = value;
    orderNumber.disabled = value;
    findButton.disabled = value;
    cancelButton.disabled = value;
    nextStatus.disabled = value;
    updateStatusButton.disabled = value;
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

  // Sends PATCH /orders/{id} with the chosen status, the same route the
  // cancel button uses. A refused move (409) shows the server's message.
  updateStatusButton.addEventListener('click', async () => {
    if (busy || !canManageOrders() || currentOrderId === null || statusChange.hidden) return;
    const id = currentOrderId;
    const status = nextStatus.value;
    if (!status) return;

    const actor = auth.customer();
    setBusy(true);
    showMessage('Updating status…');
    try {
      const order = await request(`/orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (auth.customer() !== actor) return;
      showOrder(id, order.status);
      showMessage(`Order #${id} is now ${order.status.replace(/_/g, ' ')}.`);
      loadOrders(listPage); // keep the list above in step
    } catch (error) {
      if (auth.customer() === actor) {
        showMessage(`${error.message} Look up the order again to check its status.`, true);
      }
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
      loadOrders(listPage); // the cancelled order leaves the "current orders" list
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
