import { useEffect, useState } from "react";
import axios from "axios";
import { useAuth } from "../../../context/auth/AuthUser";
import { useTheme } from "../../../context/ThemeProvider";
import { NavLink } from "react-router-dom";
import { toUKTime } from "../../../utils/dateUtilis.jsx"
import {
  DollarSign,
  TrendingUp,
  Banknote,
  BarChart,
  Users,
  Settings,
  FilePieChart,
  ArrowUp,
  ArrowDown,
  UserCheck,
  BrainCircuit,
  Bitcoin,
  Code2,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  ResponsiveContainer,
  BarChart as ReBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

// Simple skeleton shimmer
const Skeleton = ({ className }) => (
  <div
    className={`animate-pulse bg-gradient-to-r from-gray-300 via-gray-200 to-gray-300 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded ${className}`}
  ></div>
);

const fmtCurrency = (val) =>
  typeof val === "number" ? `$${val.toLocaleString()}` : val ?? "$0";

const fmtNumber = (val) =>
  typeof val === "number" ? val.toLocaleString() : val ?? "0";

/**
 * CACHING:
 * - globalDashboardCache: in-memory (fast, cleared on full page close)
 * - localStorage key 'dashboardCache_v1': persistent across reloads
 * - expiry: 5 minutes (300000 ms) — change CACHE_TTL_MS below if needed
 */
let globalDashboardCache = null;
const LOCAL_STORAGE_KEY = "dashboardCache_v1";
const CACHE_TTL_MS = 300000; // 5 minutes

const StatsOverview = () => {
  const { darkMode } = useTheme();
  const { token: authToken, logout } = useAuth() || {};
  const fallbackToken =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const token = authToken || fallbackToken;

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Trending coins state
  const [coins, setCoins] = useState([]);
  const [loadingCoins, setLoadingCoins] = useState(true);

  // Helpers for localStorage cache
  const saveCacheToLocal = (data) => {
    try {
      const payload = { data, timestamp: Date.now() };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      // ignore localStorage errors
      console.warn("Failed to save dashboard cache:", e);
    }
  };

  const loadCacheFromLocal = () => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.timestamp) return null;
      if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null; // expired
      return parsed.data;
    } catch (e) {
      return null;
    }
  };

  // Fetch Dashboard Data with caching
  useEffect(() => {
    const source = axios.CancelToken.source();

    // function to fetch fresh from API
    const fetchFromApi = async () => {
      try {
        setLoading(true);
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/admin/dashboard`,
          { headers, cancelToken: source.token }
        );
        setDashboard(res.data);
        globalDashboardCache = res.data;
        saveCacheToLocal(res.data);
      } catch (err) {
        if (axios.isCancel(err)) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          logout && logout();
          setError("Unauthorized. Please login again.");
        } else {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Failed to load dashboard."
          );
        }
      } finally {
        setLoading(false);
      }
    };

    const fetchDashboard = async () => {
      try {
        setLoading(true);

        // 1) In-memory cache
        if (globalDashboardCache) {
          setDashboard(globalDashboardCache);
          setLoading(false);
          return;
        }

        // 2) Try localStorage cache
        const localCache = loadCacheFromLocal();
        if (localCache) {
          setDashboard(localCache);
          globalDashboardCache = localCache;
          setLoading(false);
          // Background refresh to update stale data
          setTimeout(() => {
            // run background fetch but ignore errors (fetchFromApi handles token/401)
            fetchFromApi();
          }, 0);
          return;
        }

        // 3) No cache — fetch from API
        await fetchFromApi();
      } catch (err) {
        console.error("Error in fetchDashboard:", err);
        setLoading(false);
      }
    };

    fetchDashboard();

    return () => {
      try {
        source.cancel("StatsOverview unmounted");
      } catch (e) {}
    };
    // dependency intentionally authToken (token comes from authToken/fallback)
  }, [authToken]);

  // Fetch Trending Coins
  useEffect(() => {
    const source = axios.CancelToken.source();

    const fetchTrendingCoins = async () => {
      setLoadingCoins(true);
      try {
        // 1. Get trending coin IDs
        const trendingRes = await axios.get(
          "https://api.coingecko.com/api/v3/search/trending",
          { cancelToken: source.token }
        );
        const top10Ids = trendingRes.data.coins
          .slice(0, 10)
          .map((c) => c.item.id);

        // 2. Fetch price data
        const marketRes = await axios.get(
          "https://api.coingecko.com/api/v3/coins/markets",
          {
            params: {
              vs_currency: "usd",
              ids: top10Ids.join(","),
            },
            cancelToken: source.token,
          }
        );

        const formatted = marketRes.data.map((coin) => ({
          name: coin.name,
          amount: `$${coin.current_price.toLocaleString()}`,
          profit: coin.price_change_percentage_24h >= 0,
          change: coin.price_change_percentage_24h.toFixed(2),
        }));

        setCoins(formatted);
      } catch (err) {
        if (!axios.isCancel(err)) {
          console.error("Error fetching trending coins:", err);
        }
      } finally {
        setLoadingCoins(false);
      }
    };

    fetchTrendingCoins();
    return () => source.cancel("TrendingCoins unmounted");
  }, []);

  const stats = [
    {
      label: "Total Deposits",
      value: fmtCurrency(dashboard?.totalDeposits ?? 0),
      icon: <DollarSign size={28} />,
      from: "from-blue-500",
      to: "to-blue-700",
    },
    {
      label: "Active Investments",
      value: fmtCurrency(dashboard?.activeInvestments ?? 0),
      icon: <TrendingUp size={28} />,
      from: "from-green-500",
      to: "to-green-700",
    },
    {
      label: "Payouts",
      value: fmtCurrency(dashboard?.withdrawals ?? 0),
      icon: <Banknote size={28} />,
      from: "from-yellow-400",
      to: "to-yellow-600",
    },
    {
      label: "ROI Distributions",
      value: fmtCurrency(dashboard?.roiDistributions ?? 0),
      icon: <BarChart size={28} />,
      from: "from-purple-500",
      to: "to-purple-700",
    },
    {
      label: "Affiliate Growth",
      value: fmtNumber(dashboard?.affiliateGrowth ?? 0),
      icon: <Users size={28} />,
      from: "from-pink-500",
      to: "to-pink-700",
    },
    {
      label: "Total Commission",
      value: fmtCurrency(dashboard?.commissionBreakdown?.totalCommission ?? 0),
      icon: <DollarSign size={28} />,
      from: "from-gray-500",
      to: "to-gray-700",
    },
  ];

  const chartData = (dashboard?.weekly || []).map((d) => ({
    name: d.name,
    profit: d.profit ?? 0,
    growth: d.growth ?? 0,
  }));

  const actions = [
    {
      title: "Manage Users",
      desc: "View, verify or block accounts",
      icon: <Users size={24} />,
      link: "/admin/all-users-control",
    },
    {
      title: "Plateform Access",
      desc: "Review & Checking Plateform Access",
      icon: <DollarSign size={24} />,
      link: "/admin/super-admin",
    },
    {
      title: "View Withdrawals",
      desc: "Check approved/rejected",
      icon: <Settings size={24} />,
      link: "/admin/auth/withdrawals",
    },
    {
      title: "View Deposits",
      desc: "Monthly payout & ROI logs",
      icon: <FilePieChart size={24} />,
      link: "/admin/all-deposits",
    },
  ];

  const aiCryptoInsights = [
    {
      title: "AI Market Growth",
      value: dashboard?.aiInsights?.marketGrowth ?? "38%",
      isSample: dashboard?.aiInsights?.marketGrowth == null,
      desc: "Quarterly increase in AI-based investments",
      icon: <BrainCircuit size={24} />,
    },
    {
      title: "BTC Halving Impact",
      value: dashboard?.aiInsights?.btcImpact ?? "+12%",
      isSample: dashboard?.aiInsights?.btcImpact == null,
      desc: "Growth in BTC value since last halving",
      icon: <Bitcoin size={24} />,
    },
    {
      title: "AI Signal Accuracy",
      value: dashboard?.aiInsights?.signalAccuracy ?? "91.5%",
      isSample: dashboard?.aiInsights?.signalAccuracy == null,
      desc: "Success rate of AI trading bots",
      icon: <Code2 size={24} />,
    },
  ];

  const topClients = dashboard?.topClients?.length
    ? dashboard.topClients
    : [
        { name: "John D.", roi: "24%", referrals: 30 },
        { name: "Emily R.", roi: "18%", referrals: 22 },
      ];

  const activities = dashboard?.activities?.length
    ? dashboard.activities
    : [
        { action: "User John upgraded to Gold Plan", time: "2 hours ago" },
        { action: "Withdrawal of $500 approved", time: "5 hours ago" },
      ];
  const newRegistrationsOnly = dashboard?.newRegistrationsOnly.length
    ? dashboard.newRegistrationsOnly
    : "N/A";
  if (error) {
    return <div className="p-6 text-red-500">{error}</div>;
  }

  return (
    <div className="roi-overview">
      <div className="roi-page-heading">
        <h2 className="roi-page-title">Dashboard Overview</h2>
      </div>
      {/* Stats Grid */}
      <div className="roi-admin-metrics">
        {(loading ? Array(6).fill({}) : stats).map((stat, i) => (
          <motion.div
            key={i}
            // initial={{ opacity: 0, y: 30 }}
            // animate={{ opacity: 1, y: 0 }}
            // transition={{ delay: i * 0.1 }}
            className="roi-kpi"
            data-tone={stat.from}
          >
            {loading ? (
              <>
                <Skeleton className="h-4 w-24 mb-3" />
                <Skeleton className="h-8 w-20" />
              </>
            ) : (
              <>
                <div className="flex justify-between items-center">
                  <span className="roi-kpi-label">{stat.label}</span>
                  <span className="roi-kpi-icon">{stat.icon}</span>
                </div>
                <div className="roi-kpi-value">{stat.value}</div>
              </>
            )}
          </motion.div>
        ))}
      </div>

      {/* Chart + Coins */}
      <div className="roi-admin-chart-grid">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="roi-panel roi-chart-panel"
        >
          <h2 className="roi-panel-title">Total Growth (Weekly)</h2>
          {loading ? (
            <Skeleton className="h-[300px] w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <ReBarChart data={chartData}>
                <CartesianGrid vertical={false} stroke={darkMode ? "#293c4a" : "#e0e7ed"} strokeDasharray="4 4" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: darkMode ? "#a5b9c8" : "#536572", fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: darkMode ? "#a5b9c8" : "#536572", fontSize: 12 }} />
                <Tooltip
                  cursor={{ fill: darkMode ? "#203341" : "#eaf2f4" }}
                  contentStyle={{ background: darkMode ? "#172a36" : "#ffffff", color: darkMode ? "#e6f0f5" : "#132633", border: `1px solid ${darkMode ? "#344957" : "#d8e3e9"}`, borderRadius: 10 }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="profit" stackId="a" fill={darkMode ? "#31bba6" : "#128b80"} maxBarSize={38} />
                <Bar dataKey="growth" stackId="a" fill={darkMode ? "#668ad3" : "#5e83c7"} maxBarSize={38} radius={[5, 5, 0, 0]} />
              </ReBarChart>
            </ResponsiveContainer>
          )}
        </motion.div>

        {/* Coins Section */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="roi-panel roi-admin-coins"
        >
          <div className="roi-panel-heading roi-market-heading">
            <h2 className="roi-panel-title flex items-center gap-2">
              <Bitcoin size={19} /> Trending Coins
            </h2>
            <span className="roi-muted text-xs">Price / 24h</span>
          </div>
          {loadingCoins ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <ul className="roi-admin-coin-list">
              {coins.length === 0 && <li className="roi-empty">No market data available</li>}
              {coins.map((c, i) => (
                <li key={i} className="roi-admin-coin-row">
                  <span className="min-w-0 break-words">{c.name}</span>
                  <span
                    className="roi-admin-coin-value"
                  >
                    {c.amount}
                    <span className={`roi-market-delta ${c.profit ? "roi-positive" : "roi-negative"}`}>
                      {c.profit ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                      <span>{c.change}%</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </motion.div>
      </div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="roi-panel"
      >
        <h2 className="roi-panel-title">Quick Admin Actions</h2>
        <div className="roi-admin-actions">
          {actions.map((a, i) => (
            <NavLink
              key={i}
              to={a.link}
              className="roi-action-card"
            >
              <div className="flex items-center gap-3 mb-2">
                <span className="roi-action-icon">{a.icon}</span>
                <h3 className="font-semibold">{a.title}</h3>
              </div>
              <p className="roi-muted text-sm">{a.desc}</p>
            </NavLink>
          ))}
        </div>
      </motion.div>

      {/* Bottom 3 Columns */}
      <div className="roi-admin-details">
        {/* AI Insights */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="roi-panel roi-detail-panel"
        >
          <h2 className="roi-panel-title">AI & Crypto Insights</h2>
          <ul className="space-y-3">
            {(loading ? Array(3).fill({}) : aiCryptoInsights).map((item, i) =>
              loading ? (
                <Skeleton key={i} className="h-10 w-full" />
              ) : (
                <li key={i} className="roi-detail-row">
                  <div className="flex items-center gap-2 text-sm min-w-0">
                    {item.icon}
                    <div>
                      <p className="font-semibold">{item.title}</p>
                      <p className="roi-muted text-xs">{item.desc}</p>
                    </div>
                  </div>
                  <span className="roi-detail-value">
                    {item.value}
                    {item.isSample && <small className="roi-sample">Sample</small>}
                  </span>
                </li>
              )
            )}
          </ul>
          {/* New Register */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="roi-detail-nested"
          >
            <h2 className="roi-panel-title">New Registration</h2>
            <ul className="space-y-4 text-sm">
              {(loading
                ? Array(4).fill({})
                : Array.isArray(newRegistrationsOnly)
                ? newRegistrationsOnly
                : []
              ).map((a, i) =>
                loading ? (
                  <Skeleton key={i} className="h-10 w-full" />
                ) : (
                  <li
                    key={i}
                    className="roi-activity-row"
                  >
                    <p className="font-medium">{a.action}</p>
                    <p className="roi-muted text-xs">
                      {toUKTime(a.time)}
                    </p>
                  </li>
                )
              )}
            </ul>
          </motion.div>
        </motion.div>

        {/* Top Clients */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="roi-panel roi-detail-panel"
        >
          <h2 className="roi-panel-title">Top Clients {!loading && !dashboard?.topClients?.length && <small className="roi-sample">Sample</small>}</h2>
          <ul className="space-y-3">
            {(loading ? Array(6).fill({}) : topClients).map((c, i) =>
              loading ? (
                <Skeleton key={i} className="h-12 w-full" />
              ) : (
                <li key={i} className="roi-detail-row">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="roi-accent" size={18} />
                    <span>{c.name}</span>
                  </div>
                  <div className="text-sm text-right">
                    <p>Invest : {c.investmentBalance}</p>
                    <p>Roi : {c.roi}</p>
                  </div>
                </li>
              )
            )}
          </ul>
        </motion.div>

        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="roi-panel roi-detail-panel"
        >
          <h2 className="roi-panel-title">Recent Activities {!loading && !dashboard?.activities?.length && <small className="roi-sample">Sample</small>}</h2>
          <ul className="space-y-4 text-sm">
            {(loading ? Array(11).fill({}) : activities).map((a, i) =>
              loading ? (
                <Skeleton key={i} className="h-10 w-full" />
              ) : (
                <li
                  key={i}
                  className="roi-activity-row"
                >
                  <p className="font-medium">{a.action}</p>
                  <p className="roi-muted text-xs">
                    {/* {a.time} */}
                     {toUKTime(a.time)}
                    </p>
                </li>
              )
            )}
          </ul>
        </motion.div>
      </div>
    </div>
  );
};

export default StatsOverview;
