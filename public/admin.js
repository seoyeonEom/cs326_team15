let goalEditTrigger = null;
const message = document.querySelector("#admin-message");
const userSelect = document.querySelector("#admin-user-select");
const records = document.querySelector("#admin-records");

const saveSelection = () => {
  const url = new URL(window.location.href);

  url.searchParams.set("userId", userSelect.value);

  window.history.replaceState(null, "", url);
};

const refreshRecords = () => {
  return htmx.ajax(
    "GET",
    `/admin/records?userId=${encodeURIComponent(userSelect.value)}`,
    {
      target: "#admin-records",
      swap: "innerHTML",
    },
  );
};

records.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-url]");

  if (!button) return;

  const url = button.dataset.deleteUrl;
  const type = button.dataset.recordType;

  if (!window.confirm(`Delete this ${type}?`)) {
    return;
  }

  button.disabled = true;
  userSelect.disabled = true;
  message.textContent = "";

  try {
    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok || response.redirected) {
      const body = await response.json().catch(() => ({}));

      throw new Error(body.error || `Request failed (${response.status}).`);
    }

    const count = document.querySelector(`#admin-${type}-count`);

    count.textContent = Math.max(0, Number(count.textContent) - 1);

    message.textContent = `${type} deleted successfully.`;

    await refreshRecords();

    const heading = document.querySelector(
      type === "activity" ? "#admin-activities-title" : "#admin-goals-title",
    );

    heading?.focus();
  } catch (error) {
    message.textContent = `Could not complete deletion. ${error.message}`;

    button.disabled = false;
    button.focus();
  } finally {
    userSelect.disabled = false;
  }
});

document.body.addEventListener("activities-changed", async () => {
  try {
    await refreshRecords();

    message.textContent = "Activity updated successfully.";

    document.querySelector("#admin-activities-title")?.focus();
  } catch (error) {
    message.textContent = "Could not refresh records.";
  }
});

document.body.addEventListener("htmx:afterSwap", (event) => {
  const target = event.detail.target;

  if (
    target.id === "activity-edit-container" ||
    target.id === "goal-edit-container"
  ) {
    target.querySelector("input")?.focus();
  }

  if (target.id === "admin-records") {
    saveSelection();
    goalEditTrigger = null;
  }
});

document.body.addEventListener("htmx:responseError", (event) => {
  let errorMessage = `Request failed (${event.detail.xhr.status}).`;

  try {
    const body = JSON.parse(event.detail.xhr.responseText);

    errorMessage = body.error || errorMessage;
  } catch {}

  message.textContent = errorMessage;
});

records.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-goal]");

  if (editButton) {
    goalEditTrigger = editButton;
  }

  const cancelButton = event.target.closest("[data-cancel-goal-edit]");

  if (cancelButton) {
    document.querySelector("#goal-edit-container")?.replaceChildren();

    if (goalEditTrigger?.isConnected) {
      goalEditTrigger.focus();
    } else {
      document.querySelector("#admin-goals-title")?.focus();
    }

    goalEditTrigger = null;
    message.textContent = "Editing cancelled.";
  }
});

document.body.addEventListener("goals-changed", async () => {
  try {
    await refreshRecords();

    message.textContent = "Goal updated successfully.";

    document.querySelector("#admin-goals-title")?.focus();
  } catch (error) {
    message.textContent = "Could not refresh records.";
  }
});
