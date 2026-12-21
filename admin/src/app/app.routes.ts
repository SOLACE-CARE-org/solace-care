import type { Type } from '@angular/core';
import type { Routes } from '@angular/router';

import { AiControlsPage } from './ai/ai-controls.page';
import { AiModelsPage } from './ai/ai-models.page';
import { NotificationCopyPage } from './content/notification-copy.page';
import { PaymentProvidersPage } from './payments/providers.page';
import { JobsPage } from './settings/jobs.page';
import { MessageSendersPage } from './settings/senders.page';
import { ReviewedListsPage } from './shared/reviewed-lists.page';
import { areaGuard } from './auth/area.guard';
import { AuditLogPage } from './audit/audit-log.page';
import { CataloguePage } from './catalogue/catalogue.page';
import { ContentEditorPage } from './content/content-editor.page';
import { CopilotPage } from './copilot/copilot.page';
import { ContentPage } from './content/content.page';
import { PeoplePage } from './people/people.page';
import { PersonRecordPage } from './people/person-record.page';
import { AnalyticsPage } from './analytics/analytics.page';
import { OverviewPage } from './overview/overview.page';
import { BookingDetailPage } from './bookings/booking-detail.page';
import { BookingsPage } from './bookings/bookings.page';
import { CrisisQueuePage } from './crisis/crisis-queue.page';
import { environment } from '../environments/environment';
import { HealthCheckVersionPage } from './health-check/health-check-version.page';
import { HealthCheckPage } from './health-check/health-check.page';
import { ContextQuestionEditorPage } from './modules/context-question-editor.page';
import { ContextQuestionsPage } from './modules/context-questions.page';
import { ElementEditorPage } from './modules/element-editor.page';
import { ElementsPage } from './modules/elements.page';
import { EpisodeModelEditorPage } from './modules/episode-model-editor.page';
import { EpisodeModelsPage } from './modules/episode-models.page';
import { ModuleBuilderPage } from './modules/module-builder.page';
import { ModuleReviewPage } from './modules/module-review.page';
import { ModulesPage } from './modules/modules.page';
import { WordingPage } from './modules/wording.page';
import { Shell } from './layout/shell';
import { ALL_ENTRIES } from './nav/nav';
import { NoAccess } from './pages/no-access';
import { NotBuilt } from './pages/not-built';
import { PaymentsPage } from './payments/payments.page';
import { PayoutRunPage } from './payments/payout-run.page';
import { PayoutRunsPage } from './payments/payout-runs.page';
import { ReviewsPage } from './reviews/reviews.page';
import { SettingsPage } from './settings/settings.page';
import { ApplicationReviewPage } from './specialists/application-review.page';
import { ApplicationsPage } from './specialists/applications.page';
import { PracticeRequestsPage } from './specialists/practice-requests.page';
import { SpecialistRecordPage } from './specialists/specialist-record.page';
import { TeamPage } from './team/team.page';

/** Screens built so far; every other entry shows the not-built stand-in. */
const SCREENS: Record<string, Type<unknown>> = {
  overview: OverviewPage,
  analytics: AnalyticsPage,
  crisis: CrisisQueuePage,
  applications: ApplicationsPage,
  bookings: BookingsPage,
  catalogue: CataloguePage,
  content: ContentPage,
  people: PeoplePage,
  reviews: ReviewsPage,
  payments: PaymentsPage,
  payouts: PayoutRunsPage,
  specialists: SpecialistRecordPage,
  audit: AuditLogPage,
  team: TeamPage,
  settings: SettingsPage,
  modules: ModulesPage,
  'health-check': HealthCheckPage,
  ai: AiControlsPage,
  copilot: CopilotPage,
};

/**
 * Every sidebar entry is a route guarded by its area of the permission matrix. Later-phase areas
 * are not routed until their flag is on. The screens themselves arrive with their epics.
 */
export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      ...ALL_ENTRIES.filter((entry) => entry.enabled).map((entry) => ({
        path: entry.path,
        component: SCREENS[entry.path] ?? NotBuilt,
        canActivate: [areaGuard(entry.area)],
      })),
      // Detail screens open from their list and are not in the sidebar.
      {
        path: 'applications/:id',
        component: ApplicationReviewPage,
        canActivate: [areaGuard('specialists')],
      },
      {
        path: 'specialists/:id',
        component: SpecialistRecordPage,
        canActivate: [areaGuard('specialists')],
      },
      // D62: opened from Applications and the Catalogue, not from the sidebar.
      {
        path: 'practice-requests',
        component: PracticeRequestsPage,
        canActivate: [areaGuard('specialists')],
      },
      {
        path: 'bookings/:id',
        component: BookingDetailPage,
        canActivate: [areaGuard('bookings')],
      },
      // D61: opened from their screen, not from the sidebar.
      {
        path: 'content/notifications',
        component: NotificationCopyPage,
        canActivate: [areaGuard('content')],
      },
      {
        path: 'payments/providers',
        component: PaymentProvidersPage,
        canActivate: [areaGuard('payments')],
      },
      {
        path: 'settings/senders',
        component: MessageSendersPage,
        canActivate: [areaGuard('settings')],
      },
      {
        path: 'settings/jobs',
        component: JobsPage,
        canActivate: [areaGuard('settings')],
      },
      ...(environment.flags.aiControls
        ? [
            {
              path: 'ai/models',
              component: AiModelsPage,
              canActivate: [areaGuard('aiControls')],
            },
            {
              path: 'ai/lists',
              component: ReviewedListsPage,
              data: { service: 'ai' },
              canActivate: [areaGuard('aiControls')],
            },
          ]
        : []),
      {
        path: 'content/:id',
        component: ContentEditorPage,
        canActivate: [areaGuard('content')],
      },
      {
        path: 'people/:id',
        component: PersonRecordPage,
        canActivate: [areaGuard('people')],
      },
      {
        path: 'payouts/:id',
        component: PayoutRunPage,
        canActivate: [areaGuard('payments')],
      },
      // The module builder ships behind its Phase 2 flag, like its sidebar entry.
      ...(environment.flags.trackingModules
        ? [
            // Admin-defined elements (D61), opened from the modules list.
            // The word list and Tracking settings (D61), opened from the modules list.
            {
              path: 'modules/wording',
              component: WordingPage,
              canActivate: [areaGuard('trackingModules')],
            },
            {
              path: 'modules/elements',
              component: ElementsPage,
              canActivate: [areaGuard('trackingModules')],
            },
            {
              path: 'modules/elements/:id',
              component: ElementEditorPage,
              canActivate: [areaGuard('trackingModules')],
            },
            // Admin-defined episode models (D61), opened from the modules list.
            {
              path: 'modules/episode-models',
              component: EpisodeModelsPage,
              canActivate: [areaGuard('trackingModules')],
            },
            {
              path: 'modules/episode-models/:id',
              component: EpisodeModelEditorPage,
              canActivate: [areaGuard('trackingModules')],
            },
            // Admin-defined context questions (D61), opened from the modules list.
            {
              path: 'modules/context-questions',
              component: ContextQuestionsPage,
              canActivate: [areaGuard('trackingModules')],
            },
            {
              path: 'modules/context-questions/:id',
              component: ContextQuestionEditorPage,
              canActivate: [areaGuard('trackingModules')],
            },
            {
              path: 'modules/versions/:id',
              component: ModuleBuilderPage,
              canActivate: [areaGuard('trackingModules')],
            },
            {
              path: 'modules/versions/:id/review',
              component: ModuleReviewPage,
              canActivate: [areaGuard('trackingModules')],
            },
            {
              path: 'modules/lists',
              component: ReviewedListsPage,
              data: { service: 'tracking' },
              canActivate: [areaGuard('trackingModules')],
            },
          ]
        : []),
      ...(environment.flags.healthCheck
        ? [
            {
              path: 'health-check/versions/:id',
              component: HealthCheckVersionPage,
              canActivate: [areaGuard('healthCheck')],
            },
          ]
        : []),
      { path: 'no-access', component: NoAccess },
      { path: '**', component: NotBuilt },
    ],
  },
];
