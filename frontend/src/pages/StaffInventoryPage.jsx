import { useEffect, useState } from 'react';
import { Boxes, Save, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function StaffInventoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState({});
  const [savedMsg, setSavedMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/items/found', { params: { status: 'all', limit: 50 } });
      const list = res.data.items || [];
      setItems(list);
      const initial = {};
      list.forEach((it) => {
        initial[it._id] = {
          custodyLocation: it.custodyLocation || '',
          status: it.status,
        };
      });
      setEdits(initial);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (id) => {
    setSavedMsg('');
    const payload = edits[id];
    await api.patch(`/items/found/${id}`, payload);
    setSavedMsg('Custody record updated.');
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Custody & Found Inventory</h1>
        <p className="text-sm text-slate-500">
          Manage physical locker locations and item custody status across campus security desks.
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          {savedMsg}
        </div>
      )}

      {loading ? (
        <div className="h-56 bg-slate-200 rounded-2xl animate-pulse" />
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <Boxes className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm text-slate-500">No items in custody inventory.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Found At</th>
                <th className="px-4 py-3">Custody / Locker</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-slate-900">{item.title}</div>
                        <div className="text-slate-500">
                          {item.category} · {item.color}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.foundLocation}</td>
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      value={edits[item._id]?.custodyLocation ?? ''}
                      onChange={(e) =>
                        setEdits((prev) => ({
                          ...prev,
                          [item._id]: { ...prev[item._id], custodyLocation: e.target.value },
                        }))
                      }
                      className="w-56 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <select
                        value={edits[item._id]?.status ?? item.status}
                        onChange={(e) =>
                          setEdits((prev) => ({
                            ...prev,
                            [item._id]: { ...prev[item._id], status: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white outline-none"
                      >
                        <option value="available">Available</option>
                        <option value="matched">Matched</option>
                        <option value="claim_pending">Claim Pending</option>
                        <option value="recovered">Recovered</option>
                        <option value="archived">Archived</option>
                      </select>
                      <StatusBadge status={item.status} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleSave(item._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
