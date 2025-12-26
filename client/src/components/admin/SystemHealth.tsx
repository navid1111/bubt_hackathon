import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import { Activity, Cpu, Database, Server } from 'lucide-react';

interface MetricValue {
  value: number;
  labels: Record<string, string>;
}

interface Metric {
  name: string;
  help: string;
  type: string;
  values: MetricValue[];
  aggregator: string;
}

const SystemHealth: React.FC = () => {
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<{ time: string; cpuUser: number; cpuSystem: number; memory: number }[]>([]);

  const fetchMetrics = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/system-health');
      const data: Metric[] = await response.json();
      setMetrics(data);
      updateHistory(data);
      setLoading(false);
    } catch (error) {
      console.error('Failed to fetch system metrics', error);
      setLoading(false);
    }
  };

  const updateHistory = (newMetrics: Metric[]) => {
    const findMetric = (name: string) => {
      return newMetrics.find((m) => m.name === name || m.name === `nodejs_${name}`)?.values[0]?.value || 0;
    };

    const cpuUser = findMetric('process_cpu_user_seconds_total');
    const cpuSystem = findMetric('process_cpu_system_seconds_total');
    const memory = findMetric('nodejs_heap_size_used_bytes') || findMetric('process_resident_memory_bytes');
    // Note: prom-client default metrics standard names. 
    
    // Convert memory to MB
    const memoryMB = Math.round(memory / 1024 / 1024);

    setHistory((prev) => {
      const newData = {
        time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        cpuUser,
        cpuSystem,
        memory: memoryMB,
      };
      const newHistory = [...prev, newData];
      // Keep last 20 data points
      if (newHistory.length > 20) return newHistory.slice(newHistory.length - 20);
      return newHistory;
    });
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 5000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return <div className="p-6 text-center text-gray-500 animate-pulse">Loading system health...</div>;
  }

  // Extract current stats
  const findMetricValue = (name: string) => {
      return metrics.find((m) => m.name === name || m.name === `nodejs_${name}`)?.values[0]?.value || 0;
  };

  const currentMemory = findMetricValue('nodejs_heap_size_used_bytes');
  const maxMemory = findMetricValue('nodejs_heap_size_total_bytes') || 1;
  const memoryUsagePercent = Math.round((currentMemory / maxMemory) * 100);
  
  const eventLoopLag = findMetricValue('nodejs_eventloop_lag_mean_seconds');
  
  const activeHandles = findMetricValue('nodejs_active_handles_total');

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
        <Activity className="w-6 h-6 text-emerald-600" />
        System Health Monitor
      </h2>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3">
          <div className="p-3 bg-blue-50 rounded-lg">
            <Server className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Heap Usage</p>
            <p className="text-xl font-bold text-gray-800">{Math.round(currentMemory / 1024 / 1024)} MB</p>
            <p className="text-xs text-blue-600">{memoryUsagePercent}% of Heap</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3">
          <div className="p-3 bg-purple-50 rounded-lg">
            <Cpu className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Event Loop Lag</p>
            <p className="text-xl font-bold text-gray-800">{(eventLoopLag * 1000).toFixed(2)} ms</p>
            <p className="text-xs text-purple-600">Mean Delay</p>
          </div>
        </div>
        
         <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3">
          <div className="p-3 bg-amber-50 rounded-lg">
            <Database className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Active Handles</p>
            <p className="text-xl font-bold text-gray-800">{activeHandles}</p>
            <p className="text-xs text-amber-600">Open connections/files</p>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3">
           <div className="p-3 bg-emerald-50 rounded-lg">
            <Activity className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Status</p>
            <p className="text-xl font-bold text-emerald-600">Healthy</p>
            <p className="text-xs text-gray-400">Up & Running</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Memory History Chart */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Memory Usage History</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="colorMemory" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="time" tick={{fontSize: 12, fill: '#6B7280'}} tickLine={false} axisLine={false} />
                <YAxis tick={{fontSize: 12, fill: '#6B7280'}} tickLine={false} axisLine={false} unit=" MB" />
                <Tooltip 
                  contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'}} 
                />
                <Area 
                  type="monotone" 
                  dataKey="memory" 
                  stroke="#3B82F6" 
                  fillOpacity={1} 
                  fill="url(#colorMemory)" 
                  strokeWidth={2}
                  name="Heap Used"
                  animationDuration={500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CPU/Process Chart (simulated progression since these are counters) */}
         <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Metric Distribution</h3>
          <div className="h-64">
             <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.filter(m => m.name.includes('active_handles') && m.values.length > 0 && m.name !== 'nodejs_active_handles_total')}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                   <XAxis dataKey="name" tick={{fontSize: 0}} axisLine={false} />
                   <YAxis allowDecimals={false} tick={{fontSize: 12, fill: '#6B7280'}} tickLine={false} axisLine={false}/>
                   <Tooltip 
                      cursor={{fill: '#F3F4F6'}}
                      contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'}}
                   />
                    <Legend />
                   <Bar dataKey="values[0].value" name="Count" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                </BarChart>
             </ResponsiveContainer>
              <p className="text-xs text-center text-gray-400 mt-2">Active Libuv Handles (Sockets, Servers, etc.)</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SystemHealth;
