import { Box, Card, Stack, Typography, Button, ButtonBase, Avatar, TextField, FormControl, InputLabel, Select, MenuItem, Chip, InputAdornment, Autocomplete, Checkbox, Alert } from '@mui/material';
import { SaveButton } from '@/components/ui/SaveButton';
import AddRounded from '@mui/icons-material/AddRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import PlaylistAddRounded from '@mui/icons-material/PlaylistAddRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import PowerSettingsNewRounded from '@mui/icons-material/PowerSettingsNewRounded';
import BlockRounded from '@mui/icons-material/BlockRounded';
import DeleteForeverRounded from '@mui/icons-material/DeleteForeverRounded';
import { useNavigate } from 'react-router-dom';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { ROUTES } from '@/routes/routes';
import { useState, useMemo } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable, type DataTableColumn, type DataTableAction } from '@/components/ui/DataTable';
import { AppDrawer } from '@/components/ui/AppDrawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTeamsQuery, useCompetitionsQuery, usePublicRegistrationsQuery, useTeamRegistrationsQuery } from '@/hooks/queries';
import { useCreateTeam, useUpdateTeam, useSetTeamStatus, useRegisterTeam, useDeleteTeam } from '@/hooks/mutations';
import type { Team } from '@/api/teams.api';
import type { Competition } from '@/api/competitions.api';
import {
  getCompetitionTags,
  getCompetitionSubtitle,
  sortCompetitions,
} from '@/utils/competitionMeta';
import { getStatusLabel, getStatusColor } from '@/utils/statusLabels';
import { extractErrorMessage } from '@/api/axios';
import { useToast } from '@/hooks/common/useToast';
import { ReassignRegistrationModal, type ReassignRegistrationTarget } from '@/components/sport/ReassignRegistrationModal';
import { conflictsWithSelectedDivision, divisionSystemKey, registerSelectedCompetitions } from '@/utils/batchRegistrations';



/**
 * Lo que decide si un equipo puede entrar a esta competición. Son las reglas
 * que el sistema va a aplicar al armar la plantilla, así que conviene leerlas
 * antes de inscribir y no después, cuando el rechazo ya no se explica solo.
 */
const getInscriptionRules = (c: Competition): Array<{ label: string; value: string }> => [
  { label: 'Plantilla', value: `${c.minPlayers} a ${c.maxPlayers} jugadores` },
  {
    label: 'Formato',
    value:
      c.format === 'LEAGUE'
        ? `Todos contra todos · ${c.rounds} ${c.rounds === 1 ? 'ronda' : 'rondas'}`
        : 'Grupos y eliminatoria',
  },
  { label: 'Inscritos', value: `${c._count?.registrations ?? 0} equipos` },
];

const AdminTeams: React.FC = () => {
  const navigate = useNavigate();
  const deleteTeam = useDeleteTeam();
  const { data: teams = [], isLoading, refetch, error } = useTeamsQuery();
  const { data: competitions = [], isLoading: loadingCompetitions, error: competitionsError, refetch: refetchCompetitions } = useCompetitionsQuery();
  const toast = useToast();
  const create = useCreateTeam();
  const update = useUpdateTeam();
  const setStatus = useSetTeamStatus();
  const register = useRegisterTeam();
  const [open, setOpen] = useState<'create' | 'edit' | null>(null);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [anchor, setAnchor] = useState<{ el: HTMLElement; t: Team } | null>(null);
  const [regOpen, setRegOpen] = useState<{ team: Team; competitionIds: string[] } | null>(null);
  const [registering, setRegistering] = useState(false);
  const [registrationFailures, setRegistrationFailures] = useState<Array<{ name: string; message: string }>>([]);
  const [form, setForm] = useState({ name: '', leaderUsername: '', leaderPassword: '', logoUrl: '' });
  const [editForm, setEditForm] = useState({ name: '', logoUrl: '' });
  const [deletingTeam, setDeletingTeam] = useState<Team | null>(null);
  const [purgingTeam, setPurgingTeam] = useState<Team | null>(null);
  const [reassignTarget, setReassignTarget] = useState<ReassignRegistrationTarget | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterCompetition, setFilterCompetition] = useState<string>('');

  const { data: filterRegistrations = [], isLoading: loadingRegistrations, error: registrationsError, refetch: refetchRegistrations } = usePublicRegistrationsQuery(undefined, filterCompetition || undefined);

  const filteredTeams = useMemo(() => {
    return teams.filter((t) => {
      if (search && !t.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterStatus && t.status !== filterStatus) return false;
      if (filterCompetition) {
        if (!filterRegistrations.some((r) => r.team.id === t.id)) return false;
      }
      return true;
    });
  }, [teams, search, filterStatus, filterCompetition, filterRegistrations]);

  const submit = async () => {
    try {
      if (editingTeam) {
        await update.mutateAsync({ id: editingTeam.id, data: { name: editForm.name, logoUrl: editForm.logoUrl || null } as Partial<Team> });
        setOpen(null);
        setEditingTeam(null);
        toast.success('Equipo actualizado');
      } else {
        await create.mutateAsync({ name: form.name, logoUrl: form.logoUrl || null, leaderUsername: form.leaderUsername, leaderPassword: form.leaderPassword } as never);
        setOpen(null);
        setForm({ name: '', leaderUsername: '', leaderPassword: '', logoUrl: '' });
        toast.success('Equipo creado correctamente');
      }
    } catch (e) {
      toast.error(extractErrorMessage(e));
    }
  };

  const onOpenEdit = (t: Team) => {
    setEditingTeam(t);
    setEditForm({ name: t.name, logoUrl: t.logoUrl ?? '' });
    setOpen('edit');
  };
  const onOpenCreate = () => {
    setEditingTeam(null);
    setForm({ name: '', leaderUsername: '', leaderPassword: '', logoUrl: '' });
    setOpen('create');
  };

  /*
    Varias competiciones se llaman igual —"Torneo de liga" es el nombre de cada
    división— así que el selector con el puro nombre mostraba tres opciones
    idénticas y elegir era adivinar. Se ordenan como en el resto del sistema:
    liga por división, después copa, menores y especiales.
  */
  const regCompetitions = useMemo(() => sortCompetitions(competitions), [competitions]);

  /*
    Inscripciones vivas del equipo. Con esto el selector puede decir de antemano
    a qué no puede entrar, en vez de dejar que el administrador elija y se coma
    un error del servidor recién al apretar "Inscribir".
  */
  const { data: teamRegs = [], isLoading: loadingTeamRegs, error: teamRegsError, refetch: refetchTeamRegs } = useTeamRegistrationsQuery(regOpen?.team.id, true);
  const registeredIds = useMemo(
    () => new Set(teamRegs.map((r) => r.competitionId)),
    [teamRegs],
  );
  /*
    Ediciones donde el equipo ya ocupa una división. Un equipo juega una sola
    división por edición: el sistema de liga entrelaza las divisiones y de ahí
    salen el ascenso y el descenso, que no significan nada si el mismo club está
    en dos escalones a la vez. Copa, menores y especiales no cuentan.
  */
  const takenDivisionSystems = useMemo(
    () =>
      new Set(
        teamRegs
          .filter(
            (r) =>
              r.competition.kind === 'LEAGUE_DIVISION' &&
              r.status === 'ACTIVE' &&
              r.outcome !== 'WITHDRAWN',
          )
          .map((r) => divisionSystemKey(r.competition)),
      ),
    [teamRegs],
  );

  /** Por qué no se puede inscribir en esta competición, o null si sí se puede. */
  const blockedReason = (c: (typeof competitions)[number]): string | null => {
    if (registeredIds.has(c.id)) return 'Ya inscrito';
    if (c.kind === 'LEAGUE_DIVISION' && takenDivisionSystems.has(divisionSystemKey(c))) {
      return 'Ya tiene división en esta liga';
    }
    if (conflictsWithSelectedDivision(c, selectedCompetitions)) return 'Ya seleccionaste otra división de esta liga';
    return null;
  };
  const selectedCompetitions = useMemo(
    () => regCompetitions.filter((c) => regOpen?.competitionIds.includes(c.id)),
    [regCompetitions, regOpen?.competitionIds],
  );
  const submitRegistrations = async () => {
    if (!regOpen || registering || !selectedCompetitions.length || selectedCompetitions.some(blockedReason)) return;
    setRegistering(true);
    setRegistrationFailures([]);
    try {
      const { succeeded, failed } = await registerSelectedCompetitions(regOpen.competitionIds,
        (competitionId) => register.mutateAsync({ id: regOpen.team.id, competitionId }));
      if (succeeded.length) toast.success(`Equipo inscrito en ${succeeded.length} ${succeeded.length === 1 ? 'categoría' : 'categorías'}`);
      if (!failed.length) setRegOpen(null);
      else {
        setRegOpen({ ...regOpen, competitionIds: failed.map(({ id }) => id) });
        setRegistrationFailures(failed.map(({ id, error }) => ({ name: competitions.find((c) => c.id === id)?.name ?? id, message: extractErrorMessage(error) })));
        await refetchTeamRegs();
      }
    } finally {
      setRegistering(false);
    }
  };

  const columns: DataTableColumn<Team>[] = [
    {
      key: 'name', label: 'Equipo', render: (r) => (
        <ButtonBase
          type="button"
          aria-label={`Ver equipo ${r.name}`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(ROUTES.admin.teamDetail.replace(':id', r.id));
          }}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1.5,
            minHeight: 44,
            px: 0.75,
            mx: -0.75,
            borderRadius: 1.5,
            textAlign: 'left',
            '&:hover': { bgcolor: 'action.hover' },
            '&:hover .llf-team-name': { color: 'primary.main' },
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          <Avatar src={r.logoUrl ?? undefined} sx={{ width: 36, height: 36, bgcolor: 'primary.soft', color: 'primary.main', fontWeight: 700, '& img': { objectFit: 'contain' } }}>
            {r.name[0]}
          </Avatar>
          <Typography className="llf-team-name" sx={{ fontWeight: 600 }}>
            {r.name}
          </Typography>
        </ButtonBase>
      ),
    },
    {
      key: 'leader',
      label: 'Delegado',
      // El usuario es la credencial; el correo, si lo cargó, es dato de contacto.
      render: (r) =>
        r.leader ? (
          <Box>
            <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{r.leader.username}</Typography>
            {r.leader.email && (
              <Typography variant="caption" color="text.secondary">{r.leader.email}</Typography>
            )}
          </Box>
        ) : (
          '—'
        ),
      hideInMobile: true,
    },
    { key: 'regs', label: 'Inscripciones', align: 'right', render: (r) => r._count?.registrations ?? 0 },
    { key: 'active', label: 'Estado', render: (r) => <StatusBadge status={r.status} /> },
  ];
  const actions: DataTableAction<Team>[] = [
    {
      label: 'Ver detalle',
      icon: <VisibilityRounded fontSize="small" />,
      onClick: (t) => navigate(ROUTES.admin.teamDetail.replace(':id', t.id)),
    },
    {
      label: 'Editar',
      icon: <EditRounded fontSize="small" />,
      onClick: (t) => onOpenEdit(t),
    },
    {
      label: 'Inscribir en competición',
      icon: <PlaylistAddRounded fontSize="small" />,
      onClick: (t) => { setRegistrationFailures([]); setRegOpen({ team: t, competitionIds: [] }); },
    },
    {
      label: 'Cambiar torneo / categoría',
      icon: <SwapHorizRounded fontSize="small" />,
      onClick: (t) => setReassignTarget({ teamId: t.id, teamName: t.name }),
    },
    {
      label: (t) => (t.status === 'ACTIVE' ? 'Desactivar' : 'Activar'),
      icon: <PowerSettingsNewRounded fontSize="small" />,
      // Rojo si va a desactivar, verde si va a reactivar.
      color: (t) => (t.status === 'ACTIVE' ? 'error' : 'success'),
      onClick: (t) => (t.status === 'ACTIVE'
        ? setDeletingTeam(t)
        : setStatus.mutate({ id: t.id, status: 'ACTIVE' })),
    },
    {
      label: 'Bloquear / sanciones',
      icon: <BlockRounded fontSize="small" />,
      onClick: () => navigate(ROUTES.admin.teamBlocks),
    },
    {
      label: 'Eliminar definitivamente',
      icon: <DeleteForeverRounded fontSize="small" />,
      color: 'error',
      divider: true,
      onClick: (t) => setPurgingTeam(t),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Equipos"
        subtitle="Clubes inscritos en el sistema."
        action={
          <Button variant="contained" startIcon={<AddRounded />} onClick={onOpenCreate}>Nuevo equipo</Button>
        }
      />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ mb: 3 }} flexWrap="wrap">
        <TextField
          size="small"
          placeholder="Buscar equipo…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 18 }} /></InputAdornment> }}
          sx={{ minWidth: 0, flex: { sm: '1 1 220px' }, width: { xs: '100%', sm: 'auto' } }}
        />
        <FormControl size="small" sx={{ minWidth: 0, flex: { sm: '1 1 160px' }, width: { xs: '100%', sm: 'auto' } }}>
          <InputLabel>Estado</InputLabel>
          <Select label="Estado" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as string)}>
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value="ACTIVE">Activo</MenuItem>
            <MenuItem value="INACTIVE">Inactivo</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 0, flex: { sm: '1 1 180px' }, width: { xs: '100%', sm: 'auto' } }}>
          <InputLabel>Competición</InputLabel>
          <Select label="Competición" value={filterCompetition} onChange={(e) => setFilterCompetition(e.target.value as string)}>
            <MenuItem value="">Todas</MenuItem>
            {competitions.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </Select>
        </FormControl>
      </Stack>
      <DataTable
        columns={columns}
        rows={filteredTeams}
        loading={isLoading || (!!filterCompetition && loadingRegistrations)}
        error={error || (filterCompetition ? registrationsError : null)}
        onRetry={() => { void refetch(); if (filterCompetition) void refetchRegistrations(); }}
        getRowKey={(r) => r.id}
        actions={actions}
        emptyTitle="Aún no hay equipos"
        emptyDescription="Crea el primer equipo para empezar."
      />

      <AppDrawer open={!!open} onClose={() => { setOpen(null); setEditingTeam(null); }} title={editingTeam ? 'Editar equipo' : 'Nuevo equipo'} subtitle={editingTeam ? 'Actualiza los datos del equipo.' : 'Crea el equipo y el acceso de su delegado. El correo lo carga él después, desde su panel.'}>
        {open === 'edit' && editingTeam ? (
          <Stack spacing={2}>
            <TextField label="Nombre del equipo" fullWidth value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
            <ImageUpload
              value={editForm.logoUrl}
              onChange={(v) => setEditForm({ ...editForm, logoUrl: v })}
              label="Subir logo del equipo"
              hint="512 × 512 px (cuadrado, preferí PNG con fondo transparente)"
            />
            <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5} justifyContent="flex-end" sx={{ pt: 1 }}>
              <Button onClick={() => { setOpen(null); setEditingTeam(null); }}>Cancelar</Button>
              <SaveButton onClick={submit} loading={update.isPending} error={update.isError} disabled={!editForm.name}>
                {update.isPending ? 'Guardando…' : 'Guardar cambios'}
              </SaveButton>
            </Stack>
          </Stack>
        ) : (
          <Stack spacing={2}>
            <TextField label="Nombre del equipo" fullWidth value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <ImageUpload
              value={form.logoUrl}
              onChange={(v) => setForm({ ...form, logoUrl: v })}
              label="Subir logo del equipo"
              hint="512 × 512 px (cuadrado, preferí PNG con fondo transparente)"
            />
            <TextField
              label="Usuario del delegado"
              fullWidth
              value={form.leaderUsername}
              onChange={(e) => setForm({ ...form, leaderUsername: e.target.value.toLowerCase().replace(/\s+/g, '') })}
              helperText="Con esto entra al sistema. Letras sin acentos, números, punto, guion y guion bajo."
            />
            <TextField label="Contraseña del delegado" type="text" fullWidth value={form.leaderPassword} onChange={(e) => setForm({ ...form, leaderPassword: e.target.value })} inputProps={{ minLength: 6 }} helperText="Mínimo 6 caracteres, sin combinaciones obligatorias. Entregásela al delegado junto con el usuario." />
            <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5} justifyContent="flex-end" sx={{ pt: 1 }}>
              <Button onClick={() => { setOpen(null); setEditingTeam(null); }}>Cancelar</Button>
              <SaveButton onClick={submit} loading={create.isPending} error={create.isError} disabled={!form.name || !form.leaderUsername || form.leaderPassword.length < 6}>
                {create.isPending ? 'Creando…' : 'Crear equipo'}
              </SaveButton>
            </Stack>
          </Stack>
        )}
      </AppDrawer>

      <AppDrawer open={!!regOpen} onClose={() => { if (!registering) setRegOpen(null); }} title={`Inscribir a ${regOpen?.team.name ?? ''}`} subtitle="Selecciona todas las categorías en las que participará el equipo. Cada una tendrá su propia plantilla." width={560}>
        {regOpen && (
          <Stack spacing={2}>
            {(competitionsError || teamRegsError) && (
              <Alert severity="error" action={<Button color="inherit" onClick={() => { void refetchCompetitions(); void refetchTeamRegs(); }}>Reintentar</Button>}>
                No pudimos cargar las categorías o las inscripciones del equipo.
              </Alert>
            )}
            <Autocomplete
              multiple
              disableCloseOnSelect
              options={regCompetitions}
              value={selectedCompetitions}
              loading={loadingCompetitions || loadingTeamRegs}
              disabled={registering || loadingCompetitions || loadingTeamRegs || !!competitionsError || !!teamRegsError}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              getOptionLabel={(c) => [c.name, getCompetitionSubtitle(c)].filter(Boolean).join(' · ')}
              getOptionDisabled={(c) => !!blockedReason(c)}
              onChange={(_event, selected) => { setRegOpen({ ...regOpen, competitionIds: selected.map((c) => c.id) }); setRegistrationFailures([]); }}
              noOptionsText="No hay categorías disponibles"
              loadingText="Cargando categorías…"
              renderInput={(params) => <TextField {...params} label="Categorías" placeholder={selectedCompetitions.length ? '' : 'Selecciona una o varias'} helperText="Puedes buscar por nombre, división o apartado." />}
              renderOption={(props, c, { selected }) => {
                const { key, ...optionProps } = props;
                const blocked = blockedReason(c);
                return (
                  <Box component="li" key={c.id} {...optionProps} sx={{ alignItems: 'flex-start' }}>
                    <Checkbox checked={selected} tabIndex={-1} disableRipple sx={{ mt: 0.25, pointerEvents: 'none' }} />
                    <Box sx={{ minWidth: 0, py: 1 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: 14, overflowWrap: 'anywhere' }}>{c.name}</Typography>
                      <Stack direction="row" useFlexGap sx={{ mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
                        {getCompetitionTags(c).map((tag) => <Chip key={tag.label} size="small" label={tag.label} color={tag.color} variant="outlined" />)}
                        {c.status !== 'ACTIVE' && <Chip size="small" label={getStatusLabel(c.status)} color={getStatusColor(c.status)} />}
                      </Stack>
                      {blocked && <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>{blocked}</Typography>}
                    </Box>
                  </Box>
                );
              }}
              sx={{ '& .MuiAutocomplete-tag': { maxWidth: 'calc(100% - 8px)', height: 'auto', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.5 } } }}
            />
            <Typography variant="body2" color="text.secondary">
              Puedes combinar liga, copa, menores y torneos especiales. Solo se permite una división por liga y apartado en cada edición.
            </Typography>
            {registrationFailures.length > 0 && (
              <Alert severity="error">
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Estas categorías no pudieron inscribirse. Las inscripciones completadas se conservaron.</Typography>
                {registrationFailures.map((failure, index) => <Typography key={index} variant="body2" sx={{ mt: 1 }}>{failure.name}: {failure.message}</Typography>)}
              </Alert>
            )}
            {selectedCompetitions.map((competition) => (
              <Card key={competition.id} variant="outlined" sx={{ p: 2, bgcolor: 'var(--surface2)', boxShadow: 'none' }}>
                <Typography sx={{ fontWeight: 600, mb: 1 }}>{competition.name} · {getCompetitionSubtitle(competition)}</Typography>
                <Stack spacing={1}>
                  {getInscriptionRules(competition).map((rule) => (
                    <Stack key={rule.label} direction="row" spacing={2} justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">{rule.label}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right' }}>{rule.value}</Typography>
                    </Stack>
                  ))}
                </Stack>
                {competition.requiresAdminEligibility && <Typography variant="body2" sx={{ mt: 1.5, color: 'warning.main' }}>Cada jugador necesita tu habilitación antes de entrar a la plantilla.</Typography>}
                {competition.status !== 'ACTIVE' && <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>Esta competición está en {getStatusLabel(competition.status).toLowerCase()}. La inscripción se registra igual.</Typography>}
              </Card>
            ))}
            <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5} justifyContent="flex-end">
              <Button disabled={registering} onClick={() => setRegOpen(null)}>Cancelar</Button>
              <SaveButton loading={registering} busyLabel="Inscribiendo…" error={registrationFailures.length > 0} disabled={!selectedCompetitions.length || loadingCompetitions || loadingTeamRegs || !!competitionsError || !!teamRegsError || selectedCompetitions.some(blockedReason)} onClick={submitRegistrations}>
                Inscribir en {selectedCompetitions.length} {selectedCompetitions.length === 1 ? 'categoría' : 'categorías'}
              </SaveButton>
            </Stack>
          </Stack>
        )}
      </AppDrawer>

      <ConfirmDialog
        open={!!deletingTeam}
        onClose={() => setDeletingTeam(null)}
        onConfirm={async () => {
          if (deletingTeam) await setStatus.mutateAsync({ id: deletingTeam.id, status: 'INACTIVE' });
          setDeletingTeam(null);
          toast.success('Equipo desactivado');
        }}
        title="¿Desactivar equipo?"
        message={`Se desactivará "${deletingTeam?.name}". El equipo dejará de participar en competiciones activas.`}
        confirmLabel="Desactivar"
        loading={setStatus.isPending}
      />

      {/* Borrado definitivo: distinto de desactivar y sin vuelta atrás. */}
      <ConfirmDialog
        open={!!purgingTeam}
        onClose={() => setPurgingTeam(null)}
        onConfirm={async () => {
          if (!purgingTeam) return;
          try {
            await deleteTeam.mutateAsync(purgingTeam.id);
            toast.success('Equipo eliminado definitivamente');
            setPurgingTeam(null);
          } catch (e) {
            toast.error(extractErrorMessage(e));
          }
        }}
        title="¿Eliminar definitivamente?"
        message={`Se eliminará "${purgingTeam?.name}" con sus inscripciones, plantillas, partidos y resultados. No se puede deshacer. Para conservar su historial, desactívalo en vez de eliminarlo.`}
        confirmLabel="Eliminar definitivamente"
        loading={deleteTeam.isPending}
      />
      <ReassignRegistrationModal target={reassignTarget} onClose={() => setReassignTarget(null)} />
    </Box>
  );
};

export default AdminTeams;
