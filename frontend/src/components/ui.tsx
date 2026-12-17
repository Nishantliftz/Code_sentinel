import { Shield, CodeXml, LoaderCircle, Inbox, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
export function Brand() {
  return (
    <div className="flex items-center gap-3 text-[22px] font-bold tracking-tight">
      <span className="relative text-violet-400">
        <Shield size={38} />
        <CodeXml className="absolute left-[9px] top-2" size={20} />
      </span>
      Code Sentinel
    </div>
  );
}
export function ErrorBox({ message }: { message?: string }) {
  return message ? <p role="alert">{message}</p> : null;
}
export function Load<T>({
  q,
  children,
}: {
  q: { data?: T; error?: string; reload: () => void };
  children: (data: T) => ReactNode;
}) {
  return q.error ? (
    <div className="card">
      <ErrorBox message={q.error} />
      <button onClick={q.reload}>Try again</button>
    </div>
  ) : q.data === undefined ? (
    <LoaderCircle
      aria-label="Loading"
      className="animate-spin text-violet-400 m-8"
    />
  ) : (
    children(q.data)
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="text-center text-slate-400 py-10">
      <Inbox className="mx-auto mb-3" />
      {children}
    </div>
  );
}
export function Table({
  heads,
  children,
}: {
  heads: string[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-auto">
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function Modal({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog className="card" ref={ref} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Options({ values }: { values: string[] }) {
  return values.map((v) => <option key={v}>{v}</option>);
}
export function Badge({ value }: { value: string }) {
  return (
    <span className="badge" data-value={value.toLowerCase()}>
      {value}
    </span>
  );
}
