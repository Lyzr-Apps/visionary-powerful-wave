import { useState, useCallback, useRef } from 'react'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import parseLLMJson from '@/utils/jsonParser'
import {
  RefreshCw,
  Download,
  Search,
  AlertCircle,
  CheckCircle,
  Clock,
  Users,
  TrendingUp,
  Target,
} from 'lucide-react'

// Types
interface TeamMember {
  id: string
  name: string
  activities: number
  mqls: number
  projects: string[]
  status: 'active' | 'pending' | 'completed'
  response_timestamp?: string
  contact_method?: string
}

interface DashboardMetrics {
  total_mqls: number
  team_count: number
  response_rate: number
  avg_activities_per_member: number
  total_projects: number
  data_quality_score?: number
}

interface DashboardData {
  metrics: DashboardMetrics
  team_members: TeamMember[]
  collection_timestamp: string
  aggregation_timestamp?: string
  data_quality_score?: number
}

interface AgentResponse {
  status: string
  dashboard_data?: DashboardData
  aggregated_data?: DashboardData
  collected_data?: any
  team_member?: string
  errors?: string[]
  validation_results?: any
}

// Agent Configuration
const AGENTS = {
  MANAGER: '68fd2f8c058210757bf64009',
  OUTREACH: '68fd2f98a39d463331e0377f',
  AGGREGATION: '68fd2fafbe2defc486f4569b',
}

const API_KEY = 'sk-default-obhGvAo6gG9YT9tu6ChjyXLqnw7TxSGY'
const API_URL = 'https://agent-prod.studio.lyzr.ai/v3/inference/chat/'

// Utility to generate random IDs
function generateRandomId(): string {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36)
}

// Call AI Agent
async function callAIAgent(message: string, agentId: string): Promise<AgentResponse> {
  const userId = `user-${generateRandomId()}@test.com`
  const sessionId = `${agentId}-${generateRandomId()}`

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
      },
      body: JSON.stringify({
        user_id: userId,
        agent_id: agentId,
        session_id: sessionId,
        message: message,
      }),
    })

    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`)
    }

    const data = await response.json()
    const parsedResponse = parseLLMJson(JSON.stringify(data), {})
    return parsedResponse as AgentResponse
  } catch (error) {
    console.error('Agent API Error:', error)
    return {
      status: 'error',
      errors: [error instanceof Error ? error.message : 'Unknown error'],
    }
  }
}

// Mock data for demo
const MOCK_DASHBOARD_DATA: DashboardData = {
  metrics: {
    total_mqls: 47,
    team_count: 6,
    response_rate: 85,
    avg_activities_per_member: 8.3,
    total_projects: 12,
    data_quality_score: 92,
  },
  team_members: [
    {
      id: '1',
      name: 'Alice Johnson',
      activities: 12,
      mqls: 8,
      projects: ['ProjectX', 'ProjectY'],
      status: 'completed',
      response_timestamp: new Date().toISOString(),
      contact_method: 'slack',
    },
    {
      id: '2',
      name: 'Bob Smith',
      activities: 9,
      mqls: 7,
      projects: ['ProjectX', 'ProjectZ'],
      status: 'completed',
      response_timestamp: new Date().toISOString(),
      contact_method: 'slack',
    },
    {
      id: '3',
      name: 'Carol Davis',
      activities: 8,
      mqls: 6,
      projects: ['ProjectA', 'ProjectB'],
      status: 'completed',
      response_timestamp: new Date().toISOString(),
      contact_method: 'slack',
    },
    {
      id: '4',
      name: 'David Wilson',
      activities: 10,
      mqls: 9,
      projects: ['ProjectX', 'ProjectZ', 'ProjectW'],
      status: 'completed',
      response_timestamp: new Date().toISOString(),
      contact_method: 'slack',
    },
    {
      id: '5',
      name: 'Emma Brown',
      activities: 7,
      mqls: 5,
      projects: ['ProjectA'],
      status: 'pending',
      contact_method: 'slack',
    },
    {
      id: '6',
      name: 'Frank Martinez',
      activities: 6,
      mqls: 6,
      projects: ['ProjectB', 'ProjectC'],
      status: 'completed',
      response_timestamp: new Date().toISOString(),
      contact_method: 'slack',
    },
  ],
  collection_timestamp: new Date().toISOString(),
  data_quality_score: 92,
}

// Main Dashboard Component
function App() {
  const [dashboardData, setDashboardData] = useState<DashboardData>(MOCK_DASHBOARD_DATA)
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'completed'>('all')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const collectionIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Filter team members
  const filteredMembers = dashboardData.team_members.filter((member) => {
    const matchesSearch = member.name
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
    const matchesStatus =
      statusFilter === 'all' || member.status === statusFilter
    return matchesSearch && matchesStatus
  })

  // Fetch dashboard data from manager agent
  const fetchDashboardData = useCallback(async () => {
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const response = await callAIAgent(
        'Collect team data from all members and provide dashboard metrics. Request engagement data, MQL counts, and project involvement from each team member.',
        AGENTS.MANAGER
      )

      if (response.status === 'error' || !response.dashboard_data) {
        throw new Error(response.errors?.[0] || 'Failed to fetch dashboard data')
      }

      setDashboardData(response.dashboard_data)
      setSuccess('Dashboard data refreshed successfully')
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error occurred'
      setError(errorMsg)
      console.error('Error fetching dashboard:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  // Export dashboard data
  const handleExport = useCallback(() => {
    try {
      const exportData = {
        timestamp: new Date().toISOString(),
        ...dashboardData,
      }

      const dataStr = JSON.stringify(exportData, null, 2)
      const dataBlob = new Blob([dataStr], { type: 'application/json' })
      const url = URL.createObjectURL(dataBlob)
      const link = document.createElement('a')
      link.href = url
      link.download = `dashboard-${Date.now()}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      setSuccess('Dashboard exported successfully')
    } catch (err) {
      setError('Failed to export dashboard data')
    }
  }, [dashboardData])

  // Prepare chart data
  const mqlsByMember = filteredMembers
    .map((m) => ({
      name: m.name.split(' ')[0],
      mqls: m.mqls,
      activities: m.activities,
    }))
    .sort((a, b) => b.mqls - a.mqls)

  const statusDistribution = [
    {
      name: 'Completed',
      value: dashboardData.team_members.filter(
        (m) => m.status === 'completed'
      ).length,
      color: '#10B981',
    },
    {
      name: 'Pending',
      value: dashboardData.team_members.filter((m) => m.status === 'pending')
        .length,
      color: '#F59E0B',
    },
    {
      name: 'Active',
      value: dashboardData.team_members.filter((m) => m.status === 'active')
        .length,
      color: '#14B8A6',
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F9FAFB] to-[#F3F4F6]">
      {/* Header */}
      <div className="sticky top-0 z-50 border-b border-gray-200 bg-white/80 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-[#1E3A8A]">
                Marketing Dashboard
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                Real-time team performance metrics
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={fetchDashboardData}
                disabled={loading}
                className="gap-2 bg-[#1E3A8A] hover:bg-[#1E3A8A]/90"
              >
                {loading ? (
                  <>
                    <Spinner className="h-4 w-4" />
                    Collecting...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Refresh Data
                  </>
                )}
              </Button>
              <Button
                onClick={handleExport}
                variant="outline"
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Export
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Alerts */}
        {error && (
          <Alert className="mb-6 border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertTitle className="text-red-800">Error</AlertTitle>
            <AlertDescription className="text-red-700">{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="mb-6 border-emerald-200 bg-emerald-50">
            <CheckCircle className="h-4 w-4 text-emerald-600" />
            <AlertTitle className="text-emerald-800">Success</AlertTitle>
            <AlertDescription className="text-emerald-700">{success}</AlertDescription>
          </Alert>
        )}

        {/* Key Metrics */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="Total MQLs"
            value={dashboardData.metrics.total_mqls}
            icon={<Target className="h-5 w-5" />}
            change={12}
            color="bg-[#1E3A8A]"
          />
          <MetricCard
            title="Team Members"
            value={dashboardData.metrics.team_count}
            icon={<Users className="h-5 w-5" />}
            change={0}
            color="bg-[#14B8A6]"
          />
          <MetricCard
            title="Response Rate"
            value={`${dashboardData.metrics.response_rate}%`}
            icon={<TrendingUp className="h-5 w-5" />}
            change={5}
            color="bg-[#10B981]"
          />
          <MetricCard
            title="Data Quality"
            value={`${dashboardData.metrics.data_quality_score || 92}%`}
            icon={<CheckCircle className="h-5 w-5" />}
            change={2}
            color="bg-[#F59E0B]"
          />
        </div>

        {/* Charts and Team Data */}
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {/* MQLs Chart */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>MQLs by Team Member</CardTitle>
              <CardDescription>Individual contribution metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={mqlsByMember}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e5e7eb',
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="mqls"
                    fill="#1E3A8A"
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar
                    dataKey="activities"
                    fill="#14B8A6"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Status Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Response Status</CardTitle>
              <CardDescription>Team completion rate</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {statusDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-4 space-y-2">
                {statusDistribution.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">{item.name}</span>
                    <Badge
                      style={{
                        backgroundColor: item.color + '20',
                        color: item.color,
                      }}
                    >
                      {item.value}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Team Members Section */}
        <Card className="mt-8">
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Team Members</CardTitle>
                <CardDescription>
                  Individual performance and engagement data
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1 sm:flex-initial">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    placeholder="Search members..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select
                  value={statusFilter}
                  onValueChange={(value: any) => setStatusFilter(value)}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-full">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMembers.length > 0 ? (
                  filteredMembers.map((member) => (
                    <TeamMemberCard key={member.id} member={member} />
                  ))
                ) : (
                  <div className="col-span-full flex items-center justify-center rounded-lg border-2 border-dashed border-gray-300 py-12">
                    <p className="text-gray-500">No members match your search</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Metadata */}
        <div className="mt-8 text-center text-xs text-gray-500">
          <p>
            Last updated:{' '}
            {new Date(dashboardData.collection_timestamp).toLocaleString()}
          </p>
          <p>Data Quality Score: {dashboardData.data_quality_score || 92}%</p>
        </div>
      </div>
    </div>
  )
}

// Metric Card Component
function MetricCard({
  title,
  value,
  icon,
  change,
  color,
}: {
  title: string
  value: string | number
  icon: React.ReactNode
  change: number
  color: string
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">{title}</p>
            <p className="mt-2 text-3xl font-bold text-[#1E3A8A]">{value}</p>
            {change !== 0 && (
              <p className={`mt-2 text-xs ${change > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {change > 0 ? '+' : ''}{change}% from last period
              </p>
            )}
          </div>
          <div className={`${color} rounded-lg p-3 text-white`}>{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// Team Member Card Component
function TeamMemberCard({ member }: { member: TeamMember }) {
  const statusColors: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
    completed: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-700',
      icon: <CheckCircle className="h-4 w-4" />,
    },
    pending: {
      bg: 'bg-amber-50',
      text: 'text-amber-700',
      icon: <Clock className="h-4 w-4" />,
    },
    active: {
      bg: 'bg-blue-50',
      text: 'text-blue-700',
      icon: <TrendingUp className="h-4 w-4" />,
    },
  }

  const statusConfig = statusColors[member.status] || statusColors.pending

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Card className="cursor-pointer transition-all hover:shadow-lg hover:border-[#14B8A6]">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-[#1E3A8A]">{member.name}</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    {member.contact_method && `via ${member.contact_method}`}
                  </p>
                </div>
                <Badge className={`${statusConfig.bg} flex gap-1 ${statusConfig.text}`}>
                  {statusConfig.icon}
                  {member.status.charAt(0).toUpperCase() + member.status.slice(1)}
                </Badge>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-blue-50 p-3">
                  <p className="text-xs text-gray-600">MQLs</p>
                  <p className="text-2xl font-bold text-[#1E3A8A]">{member.mqls}</p>
                </div>
                <div className="rounded-lg bg-teal-50 p-3">
                  <p className="text-xs text-gray-600">Activities</p>
                  <p className="text-2xl font-bold text-[#14B8A6]">{member.activities}</p>
                </div>
              </div>

              {member.projects.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium text-gray-600">Projects</p>
                  <div className="flex flex-wrap gap-1">
                    {member.projects.slice(0, 2).map((proj) => (
                      <Badge
                        key={proj}
                        variant="outline"
                        className="text-xs"
                      >
                        {proj}
                      </Badge>
                    ))}
                    {member.projects.length > 2 && (
                      <Badge variant="outline" className="text-xs">
                        +{member.projects.length - 2}
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </DialogTrigger>

      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[#1E3A8A]">{member.name}</DialogTitle>
          <DialogDescription>Detailed team member information</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Status */}
          <div>
            <h4 className="mb-2 font-semibold text-gray-900">Status</h4>
            <Badge className={`${statusConfig.bg} flex w-fit gap-2 ${statusConfig.text}`}>
              {statusConfig.icon}
              {member.status.charAt(0).toUpperCase() + member.status.slice(1)}
            </Badge>
          </div>

          {/* Metrics */}
          <div>
            <h4 className="mb-3 font-semibold text-gray-900">Performance Metrics</h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-gray-200 p-3">
                <p className="text-xs text-gray-600">Total MQLs</p>
                <p className="text-2xl font-bold text-[#1E3A8A]">{member.mqls}</p>
              </div>
              <div className="rounded-lg border border-gray-200 p-3">
                <p className="text-xs text-gray-600">Activities</p>
                <p className="text-2xl font-bold text-[#14B8A6]">{member.activities}</p>
              </div>
            </div>
          </div>

          {/* Projects */}
          {member.projects.length > 0 && (
            <div>
              <h4 className="mb-3 font-semibold text-gray-900">Projects</h4>
              <div className="space-y-2">
                {member.projects.map((proj) => (
                  <div
                    key={proj}
                    className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 px-3"
                  >
                    <div className="h-2 w-2 rounded-full bg-[#14B8A6]" />
                    <span className="text-sm text-gray-700">{proj}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Response Timestamp */}
          {member.response_timestamp && (
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs text-gray-600">Response Time</p>
              <p className="text-sm text-gray-900">
                {new Date(member.response_timestamp).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default App