// usePrefetch
// The usePrefetch hook can help you improve the loading time of the main app page by lazy loading other secondary components that don’t need to render on the first view. The goal is to reduce bundle size and make your application respond quicker.

// For our example, let’s assume that we have a page with some information and a button that opens a modal. Before we press the button, the modal shouldn’t render and we don’t need it yet. But if we import it at the beginning of the main component, we will need more time to download its JavaScript code because it will be included in the original bundle. What we want to do is lazy load the modal component to split its code from the main component and prefetch it when the main component has been rendered the first time.

// usePrefetch hook
function usePrefetch(factory) {
  const [component, setComponent] = useState(null);

  useEffect(() => {
    factory();
    const comp = lazy(factory);
    setComponent(comp);
  }, [factory]);
  return component;
}

const importModal = () => import('./Modal');

// Usage into a main component
function App(props) {
  const [isShown, setIsShown] = useState(false);
  const Modal = usePrefetch(importModal);
  return (
    <div>
      <h1>This is part of the first build</h1>
      <button onclick={() => setIsShown(true)}>Show Modal</button>
      <Suspense fallback={<h1>Waiting for...</h1>}>{isShown && <Modal />}</Suspense>
    </div>
  );
}