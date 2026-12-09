export function Code({ title, data }: { title: string; data: unknown }) {
  return <figure className="code"><figcaption>{title}</figcaption>
    <pre aria-label={title}>{JSON.stringify(data, null, 2)}</pre>
  </figure>;
}
