import { useState } from 'react';

// Toasts y confirmaciones propias (en lugar de alert/confirm nativos).
export function useFeedback() {
  const [confirmState, setConfirmState] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = (type, message) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  const toastSuccess = (message) => addToast('success', message);
  const toastError = (message) => addToast('error', message);

  const confirmAction = ({ title, text, confirmText = 'Confirmar', cancelText = 'Cancelar' }) =>
    new Promise((resolve) => {
      setConfirmState({ title, text, confirmText, cancelText, resolve });
    });

  const resolveConfirm = (value) => {
    if (confirmState?.resolve) confirmState.resolve(value);
    setConfirmState(null);
  };

  return { toasts, confirmState, toastSuccess, toastError, confirmAction, resolveConfirm };
}
