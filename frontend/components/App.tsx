"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "asset", type: "string" }, { name: "rentPerPeriod", type: "uint256" }, { name: "periodDays", type: "uint256" }, { name: "totalPeriods", type: "uint256" }], outputs: [] },
  { name: "startLease", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "payRent", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "terminate", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getLease", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "lessor", type: "address" }, { name: "lessee", type: "address" }, { name: "asset", type: "string" }, { name: "rentPerPeriod", type: "uint256" }, { name: "period", type: "uint256" }, { name: "periodsPaid", type: "uint256" }, { name: "totalPeriods", type: "uint256" }, { name: "lastPaid", type: "uint256" }, { name: "status", type: "uint8" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "totalLeases", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;
const STATUS = ["Offered","Active","Ended"];

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [form, setForm] = useState({ asset: "", rent: "10", days: "30", periods: "12" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalLeases" });
  const { data: l, refetch: rL } = useReadContract({ address: ADDR, abi: ABI, functionName: "getLease", args: [BigInt(viewId||"0")] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rL(); reset(); setForm({asset:"",rent:"10",days:"30",periods:"12"}); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isLessee = address?.toLowerCase() === l?.lessee.toLowerCase();
  const pct = l && l.totalPeriods > 0n ? Math.round(Number(l.periodsPaid*100n/l.totalPeriods)) : 0;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🏠</span><span className="font-bold text-lg">Arc Lease</span><span className="text-xs bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} leases</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-cyan-400 to-blue-500 bg-clip-text text-transparent">Lease 🏠</h1><p className="text-gray-400 text-sm mt-1">Long-term lease with periodic rent</p></div>
        {busy && <div className="text-center text-sm text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["view","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-cyan-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="create"?"Offer Lease":"View / Pay"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Asset</label><input value={form.asset} onChange={e=>setForm(f=>({...f,asset:e.target.value}))} placeholder="Apartment 4B" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" /></div>
          <div className="grid grid-cols-3 gap-3">{[["rent","Rent/period"],["days","Period (days)"],["periods","Periods"]].map(([k,l])=><div key={k} className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">{l}</label><input value={(form as any)[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div>)}</div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.asset,parseEther(form.rent||"0"),BigInt(form.days||"1"),BigInt(form.periods||"1")]})} disabled={!isConnected||busy||!form.asset} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Offer Lease 🏠"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Lease ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" />
          {l && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-lg">{l.asset}</h3><p className="text-xs text-gray-500">lessor {fmt(l.lessor)}</p></div><span className={`text-xs px-2 py-1 rounded-full font-semibold ${l.status===1?"bg-cyan-500/20 text-cyan-400":l.status===2?"bg-gray-700 text-gray-400":"bg-amber-500/20 text-amber-400"}`}>{STATUS[l.status]}</span></div>
            <div className="flex justify-between text-sm text-gray-400"><span>{formatEther(l.rentPerPeriod)} USDC / {Number(l.period)/86400}d</span><span>{l.periodsPaid.toString()}/{l.totalPeriods.toString()} paid</span></div>
            <div className="h-2 bg-gray-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all" style={{width:`${pct}%`}} /></div>
            {l.status===0 && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"startLease",args:[BigInt(viewId)],value:l.rentPerPeriod})} disabled={!isConnected||busy} className="w-full py-3 bg-cyan-500 text-black font-bold rounded-xl hover:bg-cyan-400 disabled:opacity-40">{busy?"...":`Start Lease (pay ${formatEther(l.rentPerPeriod)} USDC)`}</button>}
            {l.status===1 && isLessee && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"payRent",args:[BigInt(viewId)],value:l.rentPerPeriod})} disabled={busy} className="w-full py-3 bg-cyan-500 text-black font-bold rounded-xl hover:bg-cyan-400 disabled:opacity-40">{busy?"...":`Pay Rent ${formatEther(l.rentPerPeriod)} USDC`}</button>}
            {l.status===1 && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"terminate",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-2 bg-gray-700 text-gray-300 font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Terminate Lease"}</button>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
