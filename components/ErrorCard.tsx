export function ErrorCard({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="error">
      <strong>{title}</strong>
      {detail}
    </div>
  );
}
