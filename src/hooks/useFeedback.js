import { useCallback, useState } from 'react';

// Toasts y confirmaciones propias (en lugar de alert/confirm nativos).
export function useFeedback() {
  const [confirmState, setConfirmState] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Funciones estables (useCallback): se pueden usar como dependencia de useEffect sin bucles.
  const addToast = useCallback((type, message) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const toastSuccess = useCallback((message) => addToast('success', message), [addToast]);
  const toastError = useCallback((message) => addToast('error', message), [addToast]);

  const confirmAction = useCallback(({ title, text, confirmText = 'Confirmar', cancelText = 'Cancelar' }) =>
    new Promise((resolve) => {
      setConfirmState({ title, text, confirmText, cancelText, resolve });
    }), []);

  const resolveConfirm = (value) => {
    if (confirmState?.resolve) confirmState.resolve(value);
    setConfirmState(null);
  };

  return { toasts, confirmState, toastSuccess, toastError, confirmAction, resolveConfirm };
}
