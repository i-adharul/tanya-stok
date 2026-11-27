export type ToolUse = { name: string; input: object; output: unknown };

const descriptions: Record<string, string> = {
  get_low_stock: "Mengambil produk yang stoknya di bawah minimum lewat API NestJS.",
  get_product_stock: "Mencari stok produk berdasarkan nama lewat API NestJS.",
  send_low_stock_alert: "Memicu webhook n8n, lalu n8n mengirim pesan ke channel Telegram demo.",
};

type Product = { name: string; stock: number; minStock: number; unit: string };

function Output({ output }: { output: unknown }) {
  // A product list reads better as a table; anything else is shown as JSON
  if (Array.isArray(output) && output.length > 0 && "minStock" in output[0]) {
    return (
      <table className="table table-sm border border-gray-200 rounded-lg">
        <thead>
          <tr><th>Produk</th><th>Stok</th><th>Minimum</th></tr>
        </thead>
        <tbody>
          {(output as Product[]).map((p) => (
            <tr key={p.name}>
              <td>{p.name}</td>
              <td className="font-mono">{p.stock} {p.unit}</td>
              <td className="font-mono">{p.minStock} {p.unit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  return <Code value={output} />;
}

function Code({ value }: { value: unknown }) {
  return (
    <pre className="bg-gray-900 text-emerald-300 rounded-lg p-3 text-xs overflow-x-auto">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

// One component: a right drawer from 1024 px, a bottom sheet below that
export default function StepsDrawer({ question, steps, onClose }: { question: string; steps: ToolUse[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end lg:items-stretch lg:justify-end" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Langkah asisten"
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full h-[85vh] rounded-t-[20px] lg:h-full lg:w-[480px] lg:rounded-none flex flex-col"
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-gray-300 lg:hidden" />
        <div className="p-5 border-b border-gray-200">
          <h2 className="text-xl font-semibold">Langkah asisten</h2>
          <p className="text-sm text-gray-600">Tool yang dipanggil untuk menjawab pesan ini.</p>
          <p className="mt-3 rounded-lg bg-surface border border-gray-200 p-3 text-sm">{question}</p>
        </div>

        <ol className="flex-1 overflow-y-auto p-5 flex flex-col gap-6">
          {steps.map((step, i) => (
            <li key={i} className="flex flex-col gap-2 min-w-0">
              <p className="font-mono font-semibold">{i + 1}. {step.name}</p>
              <p className="text-sm text-gray-600">{descriptions[step.name]}</p>
              <p className="text-xs font-semibold tracking-wider text-gray-500">INPUT</p>
              <Code value={step.input} />
              <p className="text-xs font-semibold tracking-wider text-gray-500">OUTPUT</p>
              <Output output={step.output} />
            </li>
          ))}
          <li className="rounded-lg bg-teal-soft text-teal p-3 text-sm">
            Angka di jawaban asisten diambil dari output tool di atas.
          </li>
        </ol>

        <div className="p-4 border-t border-gray-200">
          <button type="button" onClick={onClose} className="btn w-full rounded-xl bg-white border-teal text-teal">
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
