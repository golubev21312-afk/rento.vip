import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, X, Users, Building2, ShieldCheck, Search, FileText, MessageSquare } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { pageVariants } from '@/animations/variants'
import {
  adminListUsers,
  adminListProperties,
  adminGetVerifications,
  adminUpdateUserStatus,
  adminVerifyProperty,
  adminVerifyGuest,
  adminBlockUser,
  adminDeleteUser,
  adminListSupportChats,
  type AdminUser,
  type AdminProperty,
  type SupportChat,
} from '@/api/admin'

type Tab = 'users' | 'properties' | 'verifications' | 'support'

export default function Admin() {
  const { t, i18n } = useTranslation('common')
  const [activeTab, setActiveTab] = useState<Tab>('users')
  const [userSearch, setUserSearch] = useState('')
  const [propSearch, setPropSearch] = useState('')
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: adminListUsers,
    enabled: activeTab === 'users',
  })

  const { data: propsData, isLoading: propsLoading } = useQuery({
    queryKey: ['admin', 'properties'],
    queryFn: adminListProperties,
    enabled: activeTab === 'properties',
  })

  const { data: verifData, isLoading: verifLoading } = useQuery({
    queryKey: ['admin', 'verifications'],
    queryFn: adminGetVerifications,
    enabled: activeTab === 'verifications',
  })

  const { data: supportData, isLoading: supportLoading } = useQuery({
    queryKey: ['admin', 'support'],
    queryFn: adminListSupportChats,
    enabled: activeTab === 'support',
    refetchInterval: activeTab === 'support' ? 15_000 : false,
  })

  const updateRoleMut = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => adminUpdateUserStatus(id, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
  })

  const verifyPropMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'verified' | 'rejected' }) =>
      adminVerifyProperty(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'properties'] })
      qc.invalidateQueries({ queryKey: ['admin', 'verifications'] })
    },
  })

  const verifyGuestMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'verified' | 'rejected' }) =>
      adminVerifyGuest(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      qc.invalidateQueries({ queryKey: ['admin', 'verifications'] })
    },
  })

  const blockMut = useMutation({
    mutationFn: ({ id, blocked }: { id: string; blocked: boolean }) => adminBlockUser(id, blocked),
    onSuccess: (_, { blocked }) => {
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      alert(blocked ? t('admin_panel.blocked_ok') : t('admin_panel.unblocked_ok'))
    },
    onError: () => alert(t('admin_panel.action_error')),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminDeleteUser(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      alert(t('admin_panel.deleted_ok'))
    },
    onError: () => alert(t('admin_panel.action_error')),
  })

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'users', label: t('admin_panel.tab_users'), icon: <Users size={16} /> },
    { key: 'properties', label: t('admin_panel.tab_properties'), icon: <Building2 size={16} /> },
    { key: 'verifications', label: t('admin_panel.tab_verifications'), icon: <ShieldCheck size={16} /> },
    { key: 'support', label: t('admin_panel.tab_support'), icon: <MessageSquare size={16} /> },
  ]

  const ROLES = ['guest', 'host', 'admin']

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    if (!q) return usersData?.data ?? []
    return (usersData?.data ?? []).filter(
      (u: AdminUser) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    )
  }, [usersData, userSearch])

  const filteredProps = useMemo(() => {
    const q = propSearch.trim().toLowerCase()
    if (!q) return propsData?.data ?? []
    return (propsData?.data ?? []).filter(
      (p: AdminProperty) =>
        p.title.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.host_name.toLowerCase().includes(q),
    )
  }, [propsData, propSearch])

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: 'var(--space-8) var(--space-6)' }}>
        <h1 style={{
          fontFamily: "'Cormorant Garamond', Georgia, serif",
          fontSize: 'var(--text-4xl)',
          fontWeight: 300,
          marginBottom: 'var(--space-6)',
          color: 'var(--color-text-primary)',
          letterSpacing: '-0.01em',
        }}>
          {t('admin_panel.title')}
        </h1>

        {/* Вкладки */}
        <div style={{
          display: 'flex',
          gap: 'var(--space-2)',
          marginBottom: 'var(--space-6)',
          borderBottom: '1px solid var(--color-border)',
        }}>
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                padding: '10px var(--space-4)',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === tab.key ? '2px solid var(--color-accent)' : '2px solid transparent',
                cursor: 'pointer',
                color: activeTab === tab.key ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                fontWeight: activeTab === tab.key ? 500 : 400,
                fontFamily: "'DM Sans', system-ui, sans-serif",
                fontSize: 'var(--text-sm)',
                marginBottom: -1,
                transition: 'color var(--transition-fast)',
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Пользователи ─────────────────────────────────────── */}
        {activeTab === 'users' && (
          <div>
            <SearchInput value={userSearch} onChange={setUserSearch} placeholder={t('admin_panel.search')} />
            {usersLoading ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>{t('admin_panel.loading')}</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-sm)' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                      <th style={thStyle}>{t('admin_panel.user_name')}</th>
                      <th style={thStyle}>{t('admin_panel.user_email')}</th>
                      <th style={thStyle}>{t('admin_panel.user_role')}</th>
                      <th style={thStyle}>{t('admin_panel.user_verified')}</th>
                      <th style={thStyle}>{t('admin_panel.user_status')}</th>
                      <th style={thStyle}>{t('admin_panel.change_role')}</th>
                      <th style={thStyle}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u: AdminUser) => (
                      <tr
                        key={u.id}
                        style={{
                          borderBottom: '1px solid var(--color-border)',
                          background: u.is_blocked ? 'rgba(239,68,68,0.05)' : undefined,
                          opacity: u.is_blocked ? 0.75 : 1,
                        }}
                      >
                        <td style={tdStyle}>{u.name}</td>
                        <td style={tdStyle} title={u.email}>
                          <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                            {u.email}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <RoleBadge role={u.role} />
                        </td>
                        <td style={tdStyle}>
                          {u.verified ? (
                            <Check size={14} style={{ color: '#10b981' }} />
                          ) : (
                            <X size={14} style={{ color: 'var(--color-text-tertiary)' }} />
                          )}
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <VerifBadge status={u.guest_verification_status} />
                            {u.is_blocked && (
                              <span style={{
                                display: 'inline-block',
                                padding: '2px 8px',
                                borderRadius: 'var(--radius-full)',
                                fontSize: 'var(--text-xs)',
                                fontWeight: 700,
                                color: '#ef4444',
                                background: 'rgba(239,68,68,0.12)',
                              }}>
                                {t('admin_panel.blocked')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <select
                            value={u.role}
                            onChange={(e) => {
                              if (confirm(t('admin_panel.confirm_approve') + ` → ${e.target.value}?`)) {
                                updateRoleMut.mutate({ id: u.id, role: e.target.value })
                              }
                            }}
                            style={{
                              fontSize: 'var(--text-xs)',
                              padding: '4px 8px',
                              borderRadius: 'var(--radius-sm)',
                              border: '1px solid var(--color-border)',
                              background: 'var(--color-bg-secondary)',
                              color: 'var(--color-text-primary)',
                              cursor: 'pointer',
                            }}
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
                            <ActionBtn
                              label={u.is_blocked ? t('admin_panel.unblock') : t('admin_panel.block')}
                              color={u.is_blocked ? '#10b981' : '#f59e0b'}
                              onClick={() => {
                                const msg = u.is_blocked ? t('admin_panel.confirm_unblock') : t('admin_panel.confirm_block')
                                if (confirm(msg)) {
                                  blockMut.mutate({ id: u.id, blocked: !u.is_blocked })
                                }
                              }}
                            />
                            <ActionBtn
                              label={t('admin_panel.delete_user')}
                              color="var(--color-error)"
                              onClick={() => {
                                if (confirm(t('admin_panel.confirm_delete_user'))) {
                                  deleteMut.mutate(u.id)
                                }
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── Объекты ──────────────────────────────────────────── */}
        {activeTab === 'properties' && (
          <div>
            <SearchInput value={propSearch} onChange={setPropSearch} placeholder={t('admin_panel.search')} />
            {propsLoading ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>{t('admin_panel.loading')}</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-sm)' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                      <th style={thStyle}>{t('admin_panel.prop_title')}</th>
                      <th style={thStyle}>{t('admin_panel.prop_city')}</th>
                      <th style={thStyle}>{t('admin_panel.prop_host')}</th>
                      <th style={thStyle}>{t('admin_panel.prop_status')}</th>
                      <th style={thStyle}>{t('admin_panel.prop_verification')}</th>
                      <th style={thStyle}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProps.map((p: AdminProperty) => (
                      <tr key={p.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                        <td style={tdStyle}>
                          <span style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                            {p.title}
                          </span>
                        </td>
                        <td style={tdStyle}>{p.city}</td>
                        <td style={tdStyle}>{p.host_name}</td>
                        <td style={tdStyle}><StatusBadge status={p.status} /></td>
                        <td style={tdStyle}><VerifBadge status={p.verification_status} /></td>
                        <td style={tdStyle}>
                          {p.verification_status === 'pending' && (
                            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                              <ActionBtn
                                label={t('admin_panel.approve')}
                                color="#10b981"
                                onClick={() => {
                                  if (confirm(t('admin_panel.confirm_approve'))) {
                                    verifyPropMut.mutate({ id: p.id, status: 'verified' })
                                  }
                                }}
                              />
                              <ActionBtn
                                label={t('admin_panel.reject')}
                                color="var(--color-error)"
                                onClick={() => {
                                  if (confirm(t('admin_panel.confirm_reject'))) {
                                    verifyPropMut.mutate({ id: p.id, status: 'rejected' })
                                  }
                                }}
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── Верификации ───────────────────────────────────────── */}
        {activeTab === 'verifications' && (
          <div>
            {verifLoading ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>{t('admin_panel.loading')}</p>
            ) : (
              <>
                {/* Объекты */}
                <section style={{ marginBottom: 'var(--space-8)' }}>
                  <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
                    {t('admin_panel.pending_props')}
                  </h2>
                  {(verifData?.properties ?? []).length === 0 ? (
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                      {t('admin_panel.no_pending')}
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                      {(verifData?.properties ?? []).map((prop) => (
                        <div
                          key={prop.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--space-4)',
                            background: 'var(--color-bg-elevated)',
                            border: '1px solid var(--color-border)',
                            borderRadius: 'var(--radius-md)',
                            gap: 'var(--space-4)',
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, marginBottom: 2 }}>{prop.title}</div>
                            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                              {t('admin_panel.prop_host')}: {prop.host_name}
                            </div>
                            {prop.document_url && (
                              <a
                                href={prop.document_url}
                                target="_blank"
                                rel="noreferrer"
                                style={docLinkStyle}
                              >
                                <FileText size={12} />
                                {t('admin_panel.view_document')}
                              </a>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 'var(--space-2)', flexShrink: 0 }}>
                            <ActionBtn
                              label={t('admin_panel.approve')}
                              color="#10b981"
                              onClick={() => {
                                if (confirm(t('admin_panel.confirm_approve'))) {
                                  verifyPropMut.mutate({ id: prop.id, status: 'verified' })
                                }
                              }}
                            />
                            <ActionBtn
                              label={t('admin_panel.reject')}
                              color="var(--color-error)"
                              onClick={() => {
                                if (confirm(t('admin_panel.confirm_reject'))) {
                                  verifyPropMut.mutate({ id: prop.id, status: 'rejected' })
                                }
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Гости */}
                <section>
                  <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>
                    {t('admin_panel.pending_guests')}
                  </h2>
                  {(verifData?.guests ?? []).length === 0 ? (
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                      {t('admin_panel.no_pending')}
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                      {(verifData?.guests ?? []).map((guest) => (
                        <div
                          key={guest.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--space-4)',
                            background: 'var(--color-bg-elevated)',
                            border: '1px solid var(--color-border)',
                            borderRadius: 'var(--radius-md)',
                            gap: 'var(--space-4)',
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, marginBottom: 2 }}>{guest.name}</div>
                            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                              {guest.email}
                            </div>
                            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                              {guest.id_document_url && (
                                <a href={guest.id_document_url} target="_blank" rel="noreferrer" style={docLinkStyle}>
                                  <FileText size={12} />
                                  {t('admin_panel.view_id_doc')}
                                </a>
                              )}
                              {guest.selfie_url && (
                                <a href={guest.selfie_url} target="_blank" rel="noreferrer" style={docLinkStyle}>
                                  <FileText size={12} />
                                  {t('admin_panel.view_selfie')}
                                </a>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 'var(--space-2)', flexShrink: 0 }}>
                            <ActionBtn
                              label={t('admin_panel.approve')}
                              color="#10b981"
                              onClick={() => {
                                if (confirm(t('admin_panel.confirm_approve'))) {
                                  verifyGuestMut.mutate({ id: guest.id, status: 'verified' })
                                }
                              }}
                            />
                            <ActionBtn
                              label={t('admin_panel.reject')}
                              color="var(--color-error)"
                              onClick={() => {
                                if (confirm(t('admin_panel.confirm_reject'))) {
                                  verifyGuestMut.mutate({ id: guest.id, status: 'rejected' })
                                }
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}
        {/* ── Поддержка ─────────────────────────────────────────── */}
        {activeTab === 'support' && (
          <div>
            {supportLoading ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>{t('admin_panel.loading')}</p>
            ) : (supportData?.data ?? []).length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                {t('admin_panel.support_no_chats')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {(supportData?.data ?? []).map((chat: SupportChat) => (
                  <div
                    key={chat.id}
                    onClick={() => navigate(`/chat/${chat.id}`)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: 'var(--space-3) var(--space-4)',
                      background: 'var(--color-bg-elevated)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                      gap: 'var(--space-4)',
                      transition: 'background var(--transition-fast)',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-bg-secondary)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--color-bg-elevated)')}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', marginBottom: 2 }}>
                        {t('admin_panel.support_chat_with')} {chat.user_name}
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginBottom: 2 }}>
                        {chat.user_email}
                      </div>
                      {chat.last_msg && (
                        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 300 }}>
                          {t('admin_panel.support_last_msg')} {chat.last_msg}
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', flexShrink: 0 }}>
                      {chat.last_at ? new Date(chat.last_at).toLocaleString(i18n.language, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.main>
  )
}

// ── Sub-components ────────────────────────────────────────────────

function RoleBadge({ role }: { role: string }) {
  const colors: Record<string, string> = {
    admin: '#6366f1',
    host: '#10b981',
    guest: 'var(--color-text-secondary)',
  }
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: 'var(--radius-full)',
      fontSize: 'var(--text-xs)',
      fontWeight: 600,
      color: colors[role] ?? 'var(--color-text-secondary)',
      background: `${colors[role] ?? '#888'}18`,
    }}>
      {role}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: '#10b981',
    inactive: '#f59e0b',
    deleted: 'var(--color-error)',
    archived: '#6b7280',
  }
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: 'var(--radius-full)',
      fontSize: 'var(--text-xs)',
      fontWeight: 600,
      color: colors[status] ?? 'var(--color-text-secondary)',
      background: `${colors[status] ?? '#888'}18`,
    }}>
      {status}
    </span>
  )
}

function VerifBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    verified: '#10b981',
    pending: '#f59e0b',
    rejected: 'var(--color-error)',
    none: 'var(--color-text-tertiary)',
  }
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: 'var(--radius-full)',
      fontSize: 'var(--text-xs)',
      fontWeight: 600,
      color: colors[status] ?? 'var(--color-text-secondary)',
      background: `${colors[status] ?? '#888'}18`,
    }}>
      {status}
    </span>
  )
}

function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div style={{ position: 'relative', marginBottom: 'var(--space-4)', maxWidth: 320 }}>
      <Search size={14} style={{
        position: 'absolute',
        left: 10,
        top: '50%',
        transform: 'translateY(-50%)',
        color: 'var(--color-text-tertiary)',
        pointerEvents: 'none',
      }} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: '100%',
          paddingLeft: 30,
          paddingRight: 'var(--space-3)',
          paddingTop: 'var(--space-2)',
          paddingBottom: 'var(--space-2)',
          fontSize: 'var(--text-sm)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          background: 'var(--color-bg-secondary)',
          color: 'var(--color-text-primary)',
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
    </div>
  )
}

function ActionBtn({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '4px 10px',
        fontSize: 'var(--text-xs)',
        fontWeight: 600,
        color,
        background: `${color}18`,
        border: `1px solid ${color}40`,
        borderRadius: 'var(--radius-sm)',
        cursor: 'pointer',
        transition: 'background-color var(--transition-fast)',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </button>
  )
}

const thStyle: React.CSSProperties = {
  padding: '10px 12px',
  textAlign: 'left',
  fontWeight: 600,
  color: 'var(--color-text-secondary)',
  fontSize: 'var(--text-xs)',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
}

const tdStyle: React.CSSProperties = {
  padding: '10px 12px',
  color: 'var(--color-text-primary)',
  verticalAlign: 'middle',
}

const docLinkStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  marginTop: 4,
  fontSize: 'var(--text-xs)',
  color: 'var(--color-accent)',
  textDecoration: 'none',
  fontWeight: 500,
}
