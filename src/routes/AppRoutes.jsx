/* i18n-source-migrated */
import { msg as __msg } from "../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../hooks/useLanguage.js";
import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useParams, useSearchParams } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import AuthLayout from "../layouts/AuthLayout";
import CreatorAppShell from "../layouts/CreatorAppShell";
import AdminLayout from "../layouts/AdminLayout";
import SocialAppShell from "../layouts/SocialAppShell";
import ProtectedRoute from "./ProtectedRoute";
import RoleProtectedRoute from "./RoleProtectedRoute";
import ApprovedCreatorRoute from "./ApprovedCreatorRoute";
import { ROLES } from "../utils/constants";
import { useAuth } from "../hooks/useAuth";
import { defaultDestinationFor, destinationForUser, hasCreatorAccess } from "../utils/socialAccess";
import Loader from "../components/common/Loader";

const pageModules = import.meta.glob("../pages/**/*.jsx");
const lazyPage = (path) => lazy(pageModules[`${path}.jsx`]);
const BusinessVerificationPage = lazyPage("../pages/admin/BusinessVerificationPage");
const BusinessSupportInboxPage = lazyPage("../pages/admin/BusinessSupportInboxPage");
const BusinessSettingsPage = lazyPage("../pages/settings/BusinessSettingsPage");

const ExplorePage = lazyPage("../pages/public/ExplorePage");
const LoginPage = lazyPage("../pages/auth/LoginPage");
const RegisterPage = lazyPage("../pages/auth/RegisterPage");
const ForgotPasswordPage = lazyPage("../pages/auth/ForgotPasswordPage");
const ResetPasswordPage = lazyPage("../pages/auth/ResetPasswordPage");
const FanHomePage = lazyPage("../pages/fan/FanHomePage");
const MessagesPage = lazyPage("../pages/fan/MessagesPage");
const ActivityPage = lazyPage("../pages/fan/ActivityPage");
const WorldsPage = lazyPage("../pages/fan/WorldsPage");
const CreatorStudio = lazyPage("../pages/creator/CreatorStudio");
const WaysToEarnPage = lazyPage("../pages/creator/WaysToEarnPage");
const GrowPage = lazyPage("../pages/creator/GrowPage");
const GrowFanPreviewPage = lazyPage("../pages/creator/GrowFanPreviewPage");
const ReferralLandingPage = lazyPage("../pages/public/ReferralLandingPage");
const InvitationWorldPage = lazyPage("../pages/social/InvitationWorldPage");
const CreatorApplicationPage = lazyPage("../pages/creator/CreatorApplicationPage");
const CreatorVerificationPage = lazyPage("../pages/creator/CreatorVerificationPage");
const SellerVerificationPage = lazyPage("../pages/creator/SellerVerificationPage");
const IdentityVerificationManagement = lazyPage("../pages/admin/IdentityVerificationManagement");
const ContentManager = lazyPage("../pages/creator/ContentManager");
const ContentComposerPage = lazyPage("../pages/creator/ContentComposerPage");
const ContentDetailPage = lazyPage("../pages/creator/ContentDetailPage");
const EarningsPage = lazyPage("../pages/creator/EarningsPage");
const AdminDashboard = lazyPage("../pages/admin/AdminDashboard");
const AdminStaffPage = lazyPage("../pages/admin/AdminStaffPage");
const SafetyCenterPage = lazyPage("../pages/admin/SafetyCenterPage");
const UsernameProtectionPage = lazyPage("../pages/admin/UsernameProtectionPage");
const OffPlatformRulesPage = lazyPage("../pages/admin/OffPlatformRulesPage");
const GovernancePage = lazyPage("../pages/admin/GovernancePage");
const AdminAlertSettingsPage = lazyPage("../pages/admin/AdminAlertSettingsPage");
const MonitoringPage = lazyPage("../pages/admin/MonitoringPage");
const AdminUserDetailPage = lazyPage("../pages/admin/AdminUserDetailPage");
const FinanceUserPage = lazyPage("../pages/admin/FinanceUserPage");
const WorldMembershipsPage = lazyPage("../pages/admin/WorldMembershipsPage");
const AdminSecuritySetupPage = lazyPage("../pages/admin/AdminSecuritySetupPage");
const ModerationAppealPage = lazyPage("../pages/social/ModerationAppealPage");
const ContentExportPage = lazyPage("../pages/admin/ContentExportPage");
const AdminAnalyticsPage = lazyPage("../pages/admin/AdminAnalyticsPage");
const RecommendationSettingsPage = lazyPage("../pages/admin/RecommendationSettingsPage");
const UserManagement = lazyPage("../pages/admin/UserManagement");
const AdminProfilePage = lazyPage("../pages/admin/AdminProfilePage");
const CreatorVerificationQueue = lazyPage("../pages/admin/CreatorVerificationQueue");
const CreatorVerificationDetail = lazyPage("../pages/admin/CreatorVerificationDetail");
const ProfileSettingsPage = lazyPage("../pages/settings/ProfileSettingsPage");
const DirectAccessSettingsPage = lazyPage("../pages/settings/DirectAccessSettingsPage");
const MonetizationPage = lazyPage("../pages/settings/MonetizationPage");
const SettingsPage = lazyPage("../pages/settings/SettingsPage");
const CreatorSettingsPage = lazyPage("../pages/creator/CreatorSettingsPage");
const CreatorSecurityPage = lazyPage("../pages/creator/CreatorSecurityPage");
const AccountSecurityPage = lazyPage("../pages/settings/AccountSecurityPage");
const UnifiedProfilePage = lazyPage("../pages/social/UnifiedProfilePage");
const ProfileStatusPage = lazyPage("../pages/social/ProfileStatusPage");
const DreamEditorPage = lazyPage("../pages/social/DreamEditorPage");
const CreateHubPage = lazyPage("../pages/create/CreateHubPage");
const SeenComposerPage = lazyPage("../pages/creator/SeenComposerPage");
const SeenFeedPage = lazyPage("../pages/social/SeenFeedPage");
const SeenPermalinkPage = lazyPage("../pages/social/SeenPermalinkPage");
const ShareSeenAsStoryPage = lazyPage("../pages/social/ShareSeenAsStoryPage");
const StoryPermalinkPage = lazyPage("../pages/social/StoryPermalinkPage");
const PublicationModeration = lazyPage("../pages/admin/PublicationModeration");
const PublicationModerationDetail = lazyPage("../pages/admin/PublicationModerationDetail");
const WelcomeEmailSettingsPage = lazyPage("../pages/admin/WelcomeEmailSettingsPage");
const CreatorAnnouncementsPage = lazyPage("../pages/admin/CreatorAnnouncementsPage");
const WorldComposerPage = lazyPage("../pages/creator/WorldComposerPage");
const WorldReaderPage = lazyPage("../pages/social/WorldReaderPage");
const OrbitPage = lazyPage("../pages/social/OrbitPage");
const WalletPage = lazyPage("../pages/social/WalletPage");
const WalletLedgerPage = lazyPage("../pages/social/WalletLedgerPage");
const WithdrawPage = lazyPage("../pages/social/WithdrawPage");
const IncomeToCoinsPage = lazyPage("../pages/social/IncomeToCoinsPage");
const PurchasesPage = lazyPage("../pages/social/PurchasesPage");
const MembershipsPage = lazyPage("../pages/social/MembershipsPage");
const MembershipCancellationPage = lazyPage("../pages/social/MembershipCancellationPage");
const BankReviewPage = lazyPage("../pages/admin/BankReviewPage");
const FinancialAdminPage = lazyPage("../pages/admin/FinancialAdminPage");
const CountryFeatureSettingsPage = lazyPage("../pages/admin/CountryFeatureSettingsPage");
const DirectAccessEscrowPage = lazyPage("../pages/admin/DirectAccessEscrowPage");
const CreatorReferralOperationsPage = lazyPage("../pages/admin/CreatorReferralOperationsPage");
const MoneyOverviewPage = lazyPage("../pages/admin/MoneyOverviewPage");
const PayoutOperationsPage = lazyPage("../pages/admin/PayoutOperationsPage");
const SavedPage = lazyPage("../pages/social/SavedPage");
const JoinedInvitationsPage = lazyPage("../pages/social/JoinedInvitationsPage");
const ArchivePage = lazyPage("../pages/social/ArchivePage");
const AdminReportListPage = lazyPage("../pages/admin/AdminReportListPage");
const AdminReportDetailPage = lazyPage("../pages/admin/AdminReportDetailPage");
const OwnerViewPage = lazyPage("../pages/admin/OwnerViewPage");
const SupportRequestsPage = lazyPage("../pages/admin/SupportRequestsPage");
const DiscoverBoostsPage = lazyPage("../pages/admin/DiscoverBoostsPage");
const DreamReviewPage = lazyPage("../pages/admin/DreamReviewPage");
const BuySellRulesPage = lazyPage("../pages/admin/BuySellRulesPage");
const ChildSafetyPage = lazyPage("../pages/admin/ChildSafetyPage");
const EntityDetailPage = lazyPage("../pages/social/EntityDetailPage");
const WallExplorePage = lazyPage("../pages/social/WallExplorePage");
const WallSearchPage = lazyPage("../pages/social/WallSearchPage");
const OfficialSeenPage = lazyPage("../pages/social/OfficialSeenPage");
const SearchPage = lazyPage("../pages/social/SearchPage");
const DiscoverPage = lazyPage("../pages/social/DiscoverPage");
const PostDetailPage = lazyPage("../pages/social/PostDetailPage");
const OnboardingPage = lazyPage("../pages/onboarding/OnboardingPage");
const WelcomePage = lazyPage("../pages/onboarding/WelcomePage");
const PublicStoryInterestsPage = lazyPage("../pages/onboarding/PublicStoryInterestsPage");
const AccountSettingsPage = lazyPage("../pages/settings/AccountSettingsPage");
const PrivacySettingsPage = lazyPage("../pages/settings/PrivacySettingsPage");
const NotificationSettingsPage = lazyPage("../pages/settings/NotificationSettingsPage");
const ContentPreferencesPage = lazyPage("../pages/settings/ContentPreferencesPage");
const SupportPage = lazyPage("../pages/settings/SupportPage");
const GiftManagementPage = lazyPage("../pages/admin/GiftManagementPage");
const LimitedReachPage = lazyPage("../pages/admin/LimitedReachPage");
const VerifiedCreatorPage = lazyPage("../pages/creator/VerifiedCreatorPage");

function RootRedirect() {
  __useUiLanguage();
  const { loading, user } = useAuth();
  if (loading) return null;
  if (user?.role === ROLES.ADMIN) return <Navigate replace to={user.adminTwoFactorRequired !== false && !user.adminTwoFactorEnabled ? "/admin/security" : user.adminRole === "FINANCE" ? "/admin/financial" : "/admin/dashboard"} />;
  return <Navigate replace to={user ? defaultDestinationFor(user.role) : "/welcome"} />;
}

function GuestOnlyRoute() {
  __useUiLanguage();
  const { loading, user } = useAuth();
  if (loading) return <div className="grid min-h-[100dvh] place-items-center"><Loader label={__msg("onboarding.checkingSession")} /></div>;
  if (user) return <Navigate replace to={destinationForUser(user)} />;
  return <Outlet />;
}

function LegacyCreatorProfileRedirect() {
  __useUiLanguage();
  const { username } = useParams();
  return <Navigate replace to={`/profile/${encodeURIComponent(username)}`} />;
}

function ExperienceRedirect() {
  __useUiLanguage();
  const { id } = useParams();
  return <Navigate replace to={`/seen/${encodeURIComponent(id)}?overview=1`} />;
}

function ProfileRoute() {
  __useUiLanguage();
  const { loading, user } = useAuth();
  if (loading) return null;
  if (user?.role === ROLES.ADMIN) return <div className="min-h-[100dvh] bg-[#0a0c0f]"><main className="mx-auto min-h-[100dvh] w-full max-w-[440px] border-x border-white/10 bg-[#0a0c0f] shadow-2xl"><UnifiedProfilePage embedded /></main></div>;
  return <SocialAppShell><UnifiedProfilePage embedded /></SocialAppShell>;
}

function WorldRoute() {
  __useUiLanguage();
  const { id } = useParams();
  const { loading, user } = useAuth();
  if (loading) return null;
  if (user?.role === ROLES.ADMIN) return <WorldReaderPage key={id} />;
  return <SocialAppShell><WorldReaderPage key={id} /></SocialAppShell>;
}

function SharedSocialRoute({ children }) {
  __useUiLanguage();
  const { loading, user } = useAuth();
  if (loading) return null;
  if (user?.role === ROLES.ADMIN) return children;
  return <SocialAppShell>{children}</SocialAppShell>;
}

function WallRoute() {
  __useUiLanguage();
  const [params] = useSearchParams();
  const post = params.get("post");
  return post ? <Navigate replace to={`/posts/${encodeURIComponent(post)}`} /> : <FanHomePage />;
}

function SeenCreationRoute() {
  __useUiLanguage();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const paid = searchParams.get("type") === "paid";
  const approved = hasCreatorAccess(user);
  if (paid && !approved) return <Navigate replace state={{ approvalRequired: true, requestedFeature: "paid-seen" }} to="/creator/verification" />;
  return <SeenComposerPage />;
}

function AppRoutes() {
  __useUiLanguage();
  return <Suspense fallback={<div className="grid min-h-[50vh] place-items-center"><Loader label={__msg("routes.loadingPage")} /></div>}><Routes>
    <Route element={<MainLayout />}>
      <Route index element={<RootRedirect />} />
      <Route path="/explore" element={<ExplorePage />} />
      <Route path="/creators/:username" element={<LegacyCreatorProfileRedirect />} />
      <Route path="/invite/:code" element={<ReferralLandingPage />} />
    </Route>

    <Route element={<GuestOnlyRoute />}>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
      </Route>
      <Route path="/welcome" element={<WelcomePage />} />
      <Route path="/start/interests" element={<PublicStoryInterestsPage />} />
    </Route>

    <Route element={<ProtectedRoute />}>
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/onboarding/:step" element={<OnboardingPage />} />
      <Route element={<RoleProtectedRoute allowedRoles={[ROLES.FAN, ROLES.CREATOR]} requireCreatorApproval={false} />}>
        <Route element={<SocialAppShell />}>
          <Route path="/wall" element={<WallRoute />} />
          <Route path="/home" element={<Navigate replace to="/wall" />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/profile/seen" element={<OfficialSeenPage />} />
          <Route path="/wall/search" element={<WallSearchPage />} />
          <Route path="/wall/explore" element={<WallExplorePage />} />
          <Route path="/seen" element={<SeenFeedPage />} />
          <Route path="/seen/:id/share/story" element={<ShareSeenAsStoryPage />} />
          <Route path="/orbit" element={<OrbitPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/appeals/:model/:reportId" element={<ModerationAppealPage />} />
          <Route path="/stories/:id" element={<StoryPermalinkPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/saved/:category" element={<SavedPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/invitations" element={<JoinedInvitationsPage />} />
          <Route path="/invitations/:code" element={<InvitationWorldPage />} />
          <Route path="/places/:id" element={<EntityDetailPage />} />
          <Route path="/books/:id" element={<EntityDetailPage />} />
          <Route path="/profile" element={<UnifiedProfilePage owner />} />
          <Route path="/profile/status" element={<ProfileStatusPage />} />
          <Route path="/profile/dream" element={<DreamEditorPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/business" element={<BusinessSettingsPage />} />
          <Route path="/settings/monetization" element={<MonetizationPage />} />
          <Route path="/settings/profile" element={<ProfileSettingsPage />} />
          <Route path="/settings/direct-access" element={<DirectAccessSettingsPage />} />
          <Route path="/settings/account" element={<AccountSettingsPage />} />
          <Route path="/settings/privacy" element={<PrivacySettingsPage />} />
          <Route path="/settings/notifications" element={<NotificationSettingsPage />} />
          <Route path="/settings/content" element={<ContentPreferencesPage />} />
          <Route path="/settings/support/:section" element={<SupportPage />} />
          <Route path="/creator/verified" element={<VerifiedCreatorPage />} />
          <Route path="/settings/security" element={<AccountSecurityPage />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="/wallet/withdraw" element={<WithdrawPage />} />
          <Route path="/wallet/to-coins" element={<IncomeToCoinsPage />} />
          <Route path="/wallet/ledger" element={<WalletLedgerPage />} />
          <Route path="/purchases" element={<PurchasesPage />} />
          <Route path="/memberships" element={<MembershipsPage />} />
          <Route path="/memberships/:id/cancel" element={<MembershipCancellationPage />} />
          <Route path="/experiences" element={<Navigate replace to="/profile" />} />
          <Route path="/profile/:username/experiences" element={<LegacyCreatorProfileRedirect />} />
          <Route element={<RoleProtectedRoute allowedRoles={[ROLES.FAN, ROLES.CREATOR]} requireCreatorApproval={false} />}>
            <Route path="/creator/verification" element={<CreatorVerificationPage />} />
            <Route path="/creator/seller-verification" element={<SellerVerificationPage />} />
          </Route>
          <Route path="/create" element={<CreateHubPage />} />
          <Route path="/create/seen" element={<SeenCreationRoute />} />
          <Route path="/ways-to-earn" element={<WaysToEarnPage />} />
          <Route path="/studio/seens" element={<Navigate replace to="/profile" />} />
          <Route path="/studio/seens/:id" element={<Navigate replace to="/profile" />} />
          <Route path="/studio/seens/:id/edit" element={<SeenComposerPage />} />
          <Route element={<ApprovedCreatorRoute />}>
            <Route path="/studio" element={<CreatorStudio />} />
            <Route path="/grow" element={<GrowPage />} />
            <Route path="/grow/fan-preview" element={<GrowFanPreviewPage />} />
            <Route path="/create/world" element={<WorldComposerPage premium />} />
            <Route path="/create/premium-world" element={<WorldComposerPage premium />} />
            <Route path="/create/experience" element={<Navigate replace to="/create/seen?type=paid" />} />
            <Route path="/studio/experiences/:id/edit" element={<Navigate replace to="/profile" />} />
            <Route path="/studio/worlds" element={<Navigate replace to="/profile" />} />
            <Route path="/studio/worlds/:id" element={<Navigate replace to="/profile" />} />
            <Route path="/studio/worlds/:id/edit" element={<WorldComposerPage />} />
          </Route>
          <Route path="/fan/dashboard" element={<Navigate replace to="/seen" />} />
          <Route path="/fan/home" element={<Navigate replace to="/seen" />} />
          <Route path="/fan/orbit" element={<Navigate replace to="/orbit" />} />
          <Route path="/fan/messages" element={<Navigate replace to="/messages" />} />
          <Route path="/fan/activity" element={<Navigate replace to="/activity" />} />
          <Route path="/fan/profile" element={<Navigate replace to="/profile" />} />
          <Route element={<RoleProtectedRoute allowedRoles={[ROLES.FAN]} />}>
            <Route path="/fan/worlds" element={<WorldsPage />} />
            <Route path="/fan/wallet" element={<Navigate replace to="/wallet" />} />
            <Route path="/fan/subscriptions" element={<Navigate replace to="/memberships" />} />
            <Route path="/fan/purchases" element={<Navigate replace to="/purchases" />} />
          </Route>
        </Route>
      </Route>

      <Route element={<RoleProtectedRoute allowedRoles={[ROLES.FAN, ROLES.CREATOR]} requireCreatorApproval={false} />}>
        <Route element={<CreatorAppShell />}>
            <Route path="/creator/dashboard" element={<Navigate replace to="/seen" />} />
            <Route path="/creator/application" element={<CreatorApplicationPage />} />
            <Route path="/creator/profile" element={<Navigate replace to="/profile" />} />
            <Route path="/creator/settings" element={<CreatorSettingsPage />} />
            <Route path="/creator/settings/security" element={<CreatorSecurityPage />} />
            <Route element={<ApprovedCreatorRoute />}>
              <Route path="/creator/studio" element={<Navigate replace to="/studio" />} />
              <Route path="/creator/content" element={<ContentManager />} />
              <Route path="/creator/content/new" element={<ContentComposerPage />} />
              <Route path="/creator/content/:id/edit" element={<ContentComposerPage />} />
              <Route path="/creator/content/:id" element={<ContentDetailPage />} />
              <Route path="/creator/earnings" element={<EarningsPage />} />
            </Route>
        </Route>
      </Route>

      <Route element={<RoleProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/security" element={<AdminSecuritySetupPage />} />
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
          <Route path="/admin/business-verifications" element={<BusinessVerificationPage />} />
          <Route path="/admin/support-inbox" element={<BusinessSupportInboxPage />} />
          <Route path="/admin/recommendations" element={<RecommendationSettingsPage />} />
          <Route path="/admin/users" element={<UserManagement />} />
          <Route path="/admin/users/:userId" element={<AdminUserDetailPage />} />
          <Route path="/admin/safety" element={<SafetyCenterPage />} />
          <Route path="/admin/username-protection" element={<UsernameProtectionPage />} />
          <Route path="/admin/payment-filter" element={<OffPlatformRulesPage />} />
          <Route path="/admin/governance" element={<GovernancePage />} />
          <Route path="/admin/alert-settings" element={<AdminAlertSettingsPage />} />
          <Route path="/admin/monitoring" element={<MonitoringPage />} />
          <Route path="/admin/content-export" element={<ContentExportPage />} />
          <Route element={<RoleProtectedRoute allowedRoles={[ROLES.ADMIN]} allowedAdminRoles={["MAIN_ADMIN"]} />}>
            <Route path="/admin/staff" element={<AdminStaffPage />} />
          </Route>
          <Route path="/admin/identity-verifications" element={<IdentityVerificationManagement />} />
          <Route path="/admin/fans" element={<Navigate replace to="/admin/users" />} />
          <Route path="/admin/creators" element={<Navigate replace to="/admin/users" />} />
          <Route path="/admin/creator-verifications" element={<CreatorVerificationQueue />} />
          <Route path="/admin/creator-verifications/:id" element={<CreatorVerificationDetail />} />
          <Route path="/admin/verified-creators" element={<Navigate replace to="/admin/identity-verifications" />} />
          <Route path="/admin/content-moderation" element={<Navigate replace to="/admin/publication-moderation" />} />
          <Route path="/admin/content-moderation/:id" element={<Navigate replace to="/admin/publication-moderation" />} />
          <Route path="/admin/world-approvals" element={<PublicationModeration reviewType="WORLD" />} />
          <Route path="/admin/limited-reach" element={<LimitedReachPage />} />
          <Route path="/admin/world-approvals/:id" element={<PublicationModerationDetail />} />
          <Route path="/admin/paid-seen-approvals" element={<PublicationModeration reviewType="PAID_SEEN" />} />
          <Route path="/admin/paid-seen-approvals/:id" element={<PublicationModerationDetail />} />
          <Route path="/admin/publication-moderation" element={<Navigate replace to="/admin/world-approvals" />} />
          <Route path="/admin/publication-moderation/:id" element={<PublicationModerationDetail />} />
          <Route path="/admin/moderation" element={<Navigate replace to="/admin/publication-moderation" />} />
          <Route path="/admin/welcome-email" element={<WelcomeEmailSettingsPage />} />
          <Route path="/admin/creator-announcements" element={<CreatorAnnouncementsPage />} />
          <Route path="/admin/profile" element={<AdminProfilePage />} />
          <Route element={<RoleProtectedRoute allowedRoles={[ROLES.ADMIN]} allowedAdminRoles={["MAIN_ADMIN", "MODERATOR", "FINANCE"]} />}>
            <Route path="/admin/financial" element={<FinancialAdminPage />} />
            <Route path="/admin/country-features" element={<CountryFeatureSettingsPage />} />
            <Route path="/admin/direct-access-escrow" element={<DirectAccessEscrowPage />} />
            <Route path="/admin/creator-referrals" element={<CreatorReferralOperationsPage />} />
            <Route path="/admin/money-overview" element={<MoneyOverviewPage />} />
            <Route path="/admin/payouts" element={<PayoutOperationsPage />} />
            <Route path="/admin/bank-reviews" element={<BankReviewPage />} />
            <Route path="/admin/finance/users" element={<FinanceUserPage />} />
            <Route path="/admin/world-memberships" element={<WorldMembershipsPage />} />
          </Route>
          <Route path="/admin/message-reports" element={<AdminReportListPage type="message" />} />
          <Route path="/admin/message-reports/:reportId" element={<AdminReportDetailPage type="message" />} />
          <Route path="/admin/user-reports" element={<AdminReportListPage type="user" />} />
          <Route path="/admin/user-reports/:reportId" element={<AdminReportDetailPage type="user" />} />
          <Route path="/admin/post-reports" element={<AdminReportListPage type="post" />} />
          <Route path="/admin/post-reports/:reportId" element={<AdminReportDetailPage type="post" />} />
          <Route path="/admin/owner-view" element={<OwnerViewPage />} />
          <Route path="/admin/support-requests" element={<SupportRequestsPage />} />
          <Route path="/admin/discover-boosts" element={<DiscoverBoostsPage />} />
          <Route path="/admin/dream-review" element={<DreamReviewPage />} />
          <Route path="/admin/buy-sell-rules" element={<BuySellRulesPage />} />
          <Route path="/admin/child-safety" element={<ChildSafetyPage />} />
          <Route path="/admin/gifts" element={<GiftManagementPage />} />
        </Route>
      </Route>
    </Route>

    <Route path="/profile/:username" element={<ProfileRoute />} />
    <Route path="/world/:id/inside" element={<WorldRoute />} />
    <Route path="/world/:id" element={<WorldRoute />} />
    <Route path="/seen/:id" element={<SharedSocialRoute><SeenPermalinkPage /></SharedSocialRoute>} />
    <Route path="/posts/:id" element={<SharedSocialRoute><PostDetailPage /></SharedSocialRoute>} />
    <Route path="/wall/notes/:id" element={<SharedSocialRoute><PostDetailPage legacy /></SharedSocialRoute>} />
    <Route path="/experience/:id" element={<ExperienceRedirect />} />
    <Route path="/planet/:id" element={<WorldRoute />} />

    <Route path="*" element={<Navigate replace to="/" />} />
  </Routes></Suspense>;
}

export default AppRoutes;


