import React, { useRef } from 'react';

export function useEditFormScroll() {
  const formRef = useRef(null);
  const scrollToForm = () => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return { formRef, scrollToForm };
}
