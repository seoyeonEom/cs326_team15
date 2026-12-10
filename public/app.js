const activityForm = document.querySelector("#activity-form");
const message = document.querySelector("#message");

const timedFetch = (url, options = {}) =>
  fetch(url, { ...options, signal: AbortSignal.timeout(5000) });

const fetchJSON = async (url, options = {}) => {
  let response;

  try {
    response = await timedFetch(url, options);
  } catch (error) {
    throw new Error(
      error.name === "TimeoutError"
        ? "The server did not answer within five seconds."
        : "Could not reach the server.",
    );
  }

  let body = {};

  try {
    body = await response.json();
  } catch {}

  if (!response.ok || response.redirected) {
    throw new Error(body.error || `The server answered ${response.status}.`);
  }

  return body;
};

const announceActivitiesChanged = () =>
  document.body.dispatchEvent(new Event("activities-changed"));

const restoreFocus = (element) => {
  const active = document.activeElement;
  if (element && (!active || active === document.body)) {
    element.focus();
  }
};

if (activityForm && message) {
  activityForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const activity = Object.fromEntries(new FormData(activityForm));
    const button = activityForm.querySelector('button[type="submit"]');
    const focused = document.activeElement;

    button.disabled = true;
    message.textContent = "";

    try {
      await fetchJSON("/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(activity),
      });

      activityForm.reset();
      message.textContent = "Activity saved successfully.";
      announceActivitiesChanged();
    } catch (error) {
      message.textContent = `Your activity was not saved. ${error.message}`;
    } finally {
      button.disabled = false;
      restoreFocus(focused);
    }
  });
}

const goalForm = document.querySelector("#goal-form");
const goalList = document.querySelector("#goals");

const buildGoalItem = (goal) => {
  const item = document.createElement("li");

  item.dataset.goalId = goal.id;

  item.className =
    "flex flex-col gap-3 rounded-xl border p-4 text-sm leading-6 sm:flex-row sm:items-center sm:justify-between " +
    (goal.achieved
      ? "border-emerald-300 bg-emerald-50"
      : "border-slate-200 bg-white");

  const content = document.createElement("div");
  content.className = "min-w-0 flex-1";

  const week = document.createElement("strong");
  week.textContent = `${goal.weekStart} to ${goal.weekEnd}`;

  content.append(
    week,
    ` — ${goal.method} — ${goal.completedDays}/${goal.targetDays} days` +
      (goal.achieved ? " — goal met" : ""),
  );

  const actions = document.createElement("div");
  actions.className = "flex shrink-0 flex-wrap items-center gap-2";

  for (const action of ["edit", "delete"]) {
    const button = document.createElement("button");

    button.type = "button";
    button.dataset.goalAction = action;
    button.textContent = action === "edit" ? "Edit" : "Delete";

    button.setAttribute(
      "aria-label",
      `${button.textContent} ${goal.method} goal for ${goal.weekStart}`,
    );

    button.className =
      action === "edit"
        ? "rounded-lg border border-slate-300 px-3 py-2 font-medium hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-emerald-600"
        : "rounded-lg border border-red-200 px-3 py-2 font-medium text-red-700 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-600";

    actions.append(button);
  }

  item.append(content, actions);

  return item;
};

if (goalForm && goalList && message) {
  const submitButton = document.querySelector("#goal-submit");
  const cancelButton = document.querySelector("#goal-cancel");
  const formTitle = document.querySelector("#goal-title");
  const goalsTitle = document.querySelector("#goals-title");
  const emptyMessage = document.querySelector("#goals-empty");

  let editingId = null;
  let editingButton = null;
  let busy = false;

  const updateEmptyState = () => {
    emptyMessage.hidden = goalList.children.length > 0;
  };

  const setBusy = (value) => {
    busy = value;
    submitButton.disabled = value;
    cancelButton.disabled = value;

    goalList.querySelectorAll("[data-goal-action]").forEach((button) => {
      button.disabled = value;
    });
  };

  const resetForm = () => {
    editingId = null;
    editingButton = null;

    goalForm.reset();

    formTitle.textContent = "Set a Weekly Goal";
    submitButton.textContent = "Save goal";
    cancelButton.hidden = true;
  };

  cancelButton.addEventListener("click", () => {
    const previousButton = editingButton;

    resetForm();

    message.textContent = "Editing cancelled.";

    if (previousButton?.isConnected) {
      previousButton.focus();
    } else {
      goalsTitle.focus();
    }
  });

  goalForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (busy) return;

    const goal = Object.fromEntries(new FormData(goalForm));
    const id = editingId;

    let focusTarget = submitButton;

    setBusy(true);
    message.textContent = "";

    try {
      const saved = await fetchJSON(id ? `/goals/${id}` : "/goals", {
        method: id ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(goal),
      });

      const newItem = buildGoalItem(saved);

      if (id) {
        const oldItem = Array.from(goalList.children).find(
          (item) => item.dataset.goalId === id,
        );

        oldItem?.replaceWith(newItem);

        focusTarget = newItem.querySelector('[data-goal-action="edit"]');
      } else {
        goalList.append(newItem);
      }

      resetForm();
      updateEmptyState();

      message.textContent = id
        ? "Goal updated successfully."
        : "Goal saved successfully.";
    } catch (error) {
      message.textContent = `Your goal was not saved. ${error.message}`;
    } finally {
      setBusy(false);
      focusTarget?.focus();
    }
  });

  goalList.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-goal-action]");

    if (!button || busy) return;

    const item = button.closest("[data-goal-id]");
    const id = item.dataset.goalId;
    const action = button.dataset.goalAction;

    if (action === "delete" && !window.confirm("Delete this goal?")) {
      return;
    }

    setBusy(true);
    message.textContent = "";

    let focusTarget = button;

    try {
      if (action === "edit") {
        const goal = await fetchJSON(`/goals/${id}`, {
          headers: {
            Accept: "application/json",
          },
        });

        editingId = id;
        editingButton = button;

        goalForm.elements.namedItem("week").value = goal.weekStart;

        goalForm.elements.namedItem("method").value = goal.method;

        goalForm.elements.namedItem("targetDays").value = goal.targetDays;

        formTitle.textContent = "Edit Weekly Goal";
        submitButton.textContent = "Update goal";
        cancelButton.hidden = false;

        focusTarget = goalForm.elements.namedItem("week");
      }

      if (action === "delete") {
        await fetchJSON(`/goals/${id}`, {
          method: "DELETE",
          headers: {
            Accept: "application/json",
          },
        });

        const nextItem = item.nextElementSibling || item.previousElementSibling;

        item.remove();

        if (editingId === id) {
          resetForm();
        }

        updateEmptyState();

        message.textContent = "Goal deleted successfully.";

        focusTarget =
          nextItem?.querySelector("[data-goal-action]") || goalsTitle;
      }
    } catch (error) {
      message.textContent = error.message;
    } finally {
      setBusy(false);
      focusTarget?.focus();
    }
  });

  updateEmptyState();
}

const htmxErrorText = (xhr) => {
  const fallback = `The server answered ${xhr.status}.`;

  try {
    return JSON.parse(xhr.responseText).error || fallback;
  } catch {
    return fallback;
  }
};

const methodFilter = document.querySelector("#method-filter");

if (methodFilter && message) {
  methodFilter.addEventListener("change", () => {
    message.textContent = "";
  });
}

if (message) {
  document.body.addEventListener("htmx:afterRequest", (event) => {
    if (
      event.detail.successful &&
      event.detail.requestConfig.verb === "delete"
    ) {
      message.textContent = "Activity deleted.";
      methodFilter?.focus();
    }
  });

  document.body.addEventListener("htmx:responseError", (event) => {
    message.textContent = `That didn't work. ${htmxErrorText(event.detail.xhr)}`;
  });

  document.body.addEventListener("htmx:sendError", () => {
    message.textContent = "Could not reach the server.";
  });

  document.body.addEventListener("htmx:timeout", () => {
    message.textContent = "The server did not answer within five seconds.";
  });
}

document.body.addEventListener("htmx:afterSwap", (event) => {
  if (event.detail.target.id === "activity-edit-container") {
    event.detail.target.querySelector("input")?.focus();
  }
});

document.body.addEventListener("activities-changed", () => {
  const container = document.querySelector("#activity-edit-container");

  if (container?.contains(document.activeElement)) {
    methodFilter?.focus();
  }
});
