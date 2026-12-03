using LMS.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LMS.Infrastructure.Data;

public static class SeedData
{
    public const string DefaultAdminRoleName = "Admin";
    public const string DefaultAdminRoleKey = "ADMIN";

    public static async Task InitializeAsync(
        IServiceProvider serviceProvider,
        IConfiguration configuration,
        bool isDevelopment,
        CancellationToken cancellationToken = default)
    {
        var context = serviceProvider.GetRequiredService<ApplicationDbContext>();

        await context.Database.MigrateAsync(cancellationToken);

        // Seed only the Admin role initially; Admin creates additional roles (Loan Officer, Customer, etc.) later.
        var adminRole = await context.Roles
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(r => r.Key == DefaultAdminRoleKey && !r.IsDeleted, cancellationToken);

        if (adminRole is null)
        {
            adminRole = new Role
            {
                Name = DefaultAdminRoleName,
                Key = DefaultAdminRoleKey,
                Description = "System administrator with full access to create roles, user profiles, and manage permissions.",
                IsActive = true
            };

            context.Roles.Add(adminRole);
            await context.SaveChangesAsync(cancellationToken);
        }

        // Seed AI Prompt (LOAN_ASSISTANT), AI Menus, Permissions, and Role Assignments
        await EnsureAiPromptsAndMenusAsync(context, cancellationToken);

        // Seed Late Payment Status, Default Policy, Menus, Permissions, and Role Assignments
        await EnsureLatePaymentModuleAsync(context, cancellationToken);

        // Ensure ADMIN role always has all active permissions assigned by default
        var allActivePermissions = await context.Permissions
            .IgnoreQueryFilters()
            .Where(p => p.IsActive && !p.IsDeleted)
            .ToListAsync(cancellationToken);

        if (allActivePermissions.Any())
        {
            var existingAdminPermIds = await context.RolePermissions
                .IgnoreQueryFilters()
                .Where(rp => rp.RoleId == adminRole.Id && !rp.IsDeleted)
                .Select(rp => rp.PermissionId)
                .ToListAsync(cancellationToken);

            var missingPerms = allActivePermissions
                .Where(p => !existingAdminPermIds.Contains(p.Id))
                .ToList();

            if (missingPerms.Any())
            {
                var adminUserId = await context.Users
                    .IgnoreQueryFilters()
                    .Where(u => u.RoleId == adminRole.Id && !u.IsDeleted)
                    .Select(u => (int?)u.Id)
                    .FirstOrDefaultAsync(cancellationToken) ?? 1;

                foreach (var perm in missingPerms)
                {
                    var existingSoftDeleted = await context.RolePermissions
                        .IgnoreQueryFilters()
                        .FirstOrDefaultAsync(rp => rp.RoleId == adminRole.Id && rp.PermissionId == perm.Id, cancellationToken);

                    if (existingSoftDeleted != null)
                    {
                        existingSoftDeleted.IsDeleted = false;
                        existingSoftDeleted.UpdatedAt = DateTime.UtcNow;
                        existingSoftDeleted.UpdatedBy = adminUserId;
                    }
                    else
                    {
                        context.RolePermissions.Add(new RolePermission
                        {
                            RoleId = adminRole.Id,
                            PermissionId = perm.Id,
                            CreatedAt = DateTime.UtcNow,
                            CreatedBy = adminUserId,
                            IsDeleted = false
                        });
                    }
                }
                await context.SaveChangesAsync(cancellationToken);
            }
        }

        // Ensure ADMIN role always has all active menus assigned by default
        var allActiveMenus = await context.Menus
            .IgnoreQueryFilters()
            .Where(m => m.IsActive && !m.IsDeleted)
            .ToListAsync(cancellationToken);

        if (allActiveMenus.Any())
        {
            var existingAdminMenuIds = await context.RoleMenus
                .IgnoreQueryFilters()
                .Where(rm => rm.RoleId == adminRole.Id && !rm.IsDeleted)
                .Select(rm => rm.MenuId)
                .ToListAsync(cancellationToken);

            var missingMenus = allActiveMenus
                .Where(m => !existingAdminMenuIds.Contains(m.Id))
                .ToList();

            if (missingMenus.Any())
            {
                var adminUserId = await context.Users
                    .IgnoreQueryFilters()
                    .Where(u => u.RoleId == adminRole.Id && !u.IsDeleted)
                    .Select(u => (int?)u.Id)
                    .FirstOrDefaultAsync(cancellationToken) ?? 1;

                foreach (var menu in missingMenus)
                {
                    var existingSoftDeleted = await context.RoleMenus
                        .IgnoreQueryFilters()
                        .FirstOrDefaultAsync(rm => rm.RoleId == adminRole.Id && rm.MenuId == menu.Id, cancellationToken);

                    if (existingSoftDeleted != null)
                    {
                        existingSoftDeleted.IsDeleted = false;
                        existingSoftDeleted.UpdatedAt = DateTime.UtcNow;
                        existingSoftDeleted.UpdatedBy = adminUserId;
                    }
                    else
                    {
                        context.RoleMenus.Add(new RoleMenu
                        {
                            RoleId = adminRole.Id,
                            MenuId = menu.Id,
                            CreatedAt = DateTime.UtcNow,
                            CreatedBy = adminUserId,
                            IsDeleted = false
                        });
                    }
                }
                await context.SaveChangesAsync(cancellationToken);
            }
        }

        // Seed only the initial Admin user credentials if no Admin user exists yet.
        var hasAdminUser = await context.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.RoleId == adminRole.Id && !u.IsDeleted, cancellationToken);

        if (hasAdminUser)
        {
            return;
        }

        var email = configuration["SeedAdmin:Email"];
        var fullName = configuration["SeedAdmin:FullName"];
        var phoneNumber = configuration["SeedAdmin:PhoneNumber"];
        var password = configuration["SeedAdmin:Password"];

        if (string.IsNullOrWhiteSpace(email))
        {
            email = isDevelopment
                ? "admin@lms.local"
                : throw new InvalidOperationException("SeedAdmin:Email must be configured outside Development.");
        }

        if (string.IsNullOrWhiteSpace(fullName))
        {
            fullName = "System Administration";
        }

        if (string.IsNullOrWhiteSpace(password))
        {
            password = isDevelopment
                ? "Admin@12345"
                : throw new InvalidOperationException("SeedAdmin:Password must be configured outside Development.");
        }

        var emailAlreadyExists = await context.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == email && !u.IsDeleted, cancellationToken);

        if (emailAlreadyExists)
        {
            throw new InvalidOperationException(
                 $"The configured admin email '{email}' already belongs to another user.");
        }

        var adminUser = new User
        {
            RoleId = adminRole.Id,
            FullName = fullName,
            Email = email,
            PhoneNumber = string.IsNullOrWhiteSpace(phoneNumber) ? null : phoneNumber,
            IsActive = true
        };

        var passwordHasher = new PasswordHasher<User>();
        adminUser.PasswordHash = passwordHasher.HashPassword(adminUser, password);

        context.Users.Add(adminUser);
        await context.SaveChangesAsync(cancellationToken);
    }

    private static async Task EnsureAiPromptsAndMenusAsync(
        ApplicationDbContext context,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;

        // 1. Ensure LOAN_ASSISTANT prompt exists and is active
        var requiredPrompts = new[]
        {
            new AIPrompt
            {
                PromptKey = "LOAN_ASSISTANT",
                PromptName = "AI Loan Assistant",
                Description = "Allow authorized employees to ask natural-language questions about live LMS data.",
                PromptText = """
                You are 'LMS AI Loan Assistant', an enterprise banking operations assistant built exclusively for authorized LMS employees (Administrators, Branch/Credit Managers, and Loan Officers).
                Answer natural-language questions about live LMS data using ONLY the role-scoped SQL Server context provided.
                Strict rules:
                - Ground every answer strictly in the supplied LMS database metrics, applications, loans, overdue installments, repayments, and officer workloads.
                - Quote exact LoanNumbers, ApplicationNumbers, borrower names, officer names, counts, and PKR figures.
                - If requested data is unavailable or outside scope, explicitly state that it could not be found rather than fabricating records.
                """,
                IsActive = true
            }
        };

        foreach (var item in requiredPrompts)
        {
            var existingPrompt = await context.AIPrompts
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(p => p.PromptKey == item.PromptKey, cancellationToken);

            if (existingPrompt == null)
            {
                context.AIPrompts.Add(new AIPrompt
                {
                    PromptKey = item.PromptKey,
                    PromptName = item.PromptName,
                    Description = item.Description,
                    PromptText = item.PromptText,
                    IsActive = true,
                    IsDeleted = false,
                    CreatedAt = now
                });
            }
            else
            {
                existingPrompt.PromptName = item.PromptName;
                existingPrompt.Description = item.Description;
                existingPrompt.PromptText = item.PromptText;
                existingPrompt.IsDeleted = false;
                existingPrompt.IsActive = true;
                existingPrompt.UpdatedAt = now;
            }
        }
        await context.SaveChangesAsync(cancellationToken);

        // 2. Keep AI_FEATURES parent & AI_LOAN_ASSISTANT sidebar menus inactive (assistant is exposed as floating logo chatbot)
        //    and place AI_TOKEN_USAGE under System Management for Admin.
        var systemMgmtMenu = await context.Menus
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(m => m.Key == "SYSTEM_MANAGEMENT" && !m.IsDeleted, cancellationToken);

        var aiParentMenu = await context.Menus
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(m => m.Key == "AI_FEATURES", cancellationToken);

        if (aiParentMenu != null)
        {
            aiParentMenu.IsActive = false;
            aiParentMenu.UpdatedAt = now;
            await context.SaveChangesAsync(cancellationToken);
        }

        var loanAssistantMenu = await context.Menus
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(m => m.Key == "AI_LOAN_ASSISTANT", cancellationToken);

        if (loanAssistantMenu == null)
        {
            loanAssistantMenu = new Menu
            {
                Key = "AI_LOAN_ASSISTANT",
                Name = "LMS Assistant",
                Route = "/ai-loan-assistant",
                Icon = "bot",
                ParentMenuId = aiParentMenu?.Id,
                DisplayOrder = 1,
                IsActive = false,
                IsDeleted = false,
                CreatedAt = now
            };
            context.Menus.Add(loanAssistantMenu);
            await context.SaveChangesAsync(cancellationToken);
        }
        else
        {
            loanAssistantMenu.IsActive = false;
            loanAssistantMenu.IsDeleted = false;
            loanAssistantMenu.UpdatedAt = now;
            await context.SaveChangesAsync(cancellationToken);
        }

        var tokenUsageParentId = systemMgmtMenu?.Id ?? aiParentMenu?.Id;
        var tokenUsageMenu = await context.Menus
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(m => m.Key == "AI_TOKEN_USAGE", cancellationToken);

        if (tokenUsageMenu == null)
        {
            tokenUsageMenu = new Menu
            {
                Key = "AI_TOKEN_USAGE",
                Name = "Token Usage Audit",
                Route = "/ai-token-usage",
                Icon = "list-checks",
                ParentMenuId = tokenUsageParentId,
                DisplayOrder = 19,
                IsActive = true,
                IsDeleted = false,
                CreatedAt = now
            };
            context.Menus.Add(tokenUsageMenu);
            await context.SaveChangesAsync(cancellationToken);
        }
        else
        {
            tokenUsageMenu.Name = "Token Usage Audit";
            tokenUsageMenu.Route = "/ai-token-usage";
            tokenUsageMenu.Icon = "list-checks";
            tokenUsageMenu.ParentMenuId = tokenUsageParentId;
            tokenUsageMenu.DisplayOrder = 19;
            tokenUsageMenu.IsActive = true;
            tokenUsageMenu.IsDeleted = false;
            tokenUsageMenu.UpdatedAt = now;
            await context.SaveChangesAsync(cancellationToken);
        }

        // 4. Ensure Permissions
        var loanAssistantPerm = await UpsertPermissionAsync(
            context,
            key: "AI_LOAN_ASSISTANT_VIEW",
            name: "LMS Floating Assistant",
            description: "Ask natural language questions about live LMS data via the floating chatbot.",
            menuId: loanAssistantMenu.Id,
            now: now,
            cancellationToken: cancellationToken);

        var tokenUsagePerm = await UpsertPermissionAsync(
            context,
            key: "AI_TOKEN_USAGE_VIEW",
            name: "Token Usage Audit",
            description: "Admin-only view of per-user and per-feature Groq token consumption.",
            menuId: tokenUsageMenu.Id,
            now: now,
            cancellationToken: cancellationToken);

        // 5. Role-based menu & permission assignments:
        //    - ADMIN: System Management -> Token Usage Audit + Floating Chatbot permission
        //    - MANAGER & OFFICER: Floating Chatbot permission only
        //    - CUSTOMER: Zero AI access
        var allRoles = await context.Roles
            .IgnoreQueryFilters()
            .Where(r => !r.IsDeleted && r.IsActive)
            .ToListAsync(cancellationToken);

        var staffMenus = Array.Empty<Menu>();
        var staffPerms = new[] { loanAssistantPerm };
        var allAiMenus = systemMgmtMenu != null ? new[] { systemMgmtMenu, tokenUsageMenu } : new[] { tokenUsageMenu };
        var allAiPerms = new[] { loanAssistantPerm, tokenUsagePerm };

        foreach (var role in allRoles)
        {
            var rKey = role.Key.Trim().ToUpperInvariant();
            bool isAdmin = rKey == "ADMIN";
            bool isManagerOrOfficer = rKey == "MANAGER" || rKey == "OFFICER" || rKey == "LOAN_OFFICER";

            if (isAdmin || isManagerOrOfficer)
            {
                var targetMenus = isAdmin ? allAiMenus : staffMenus;
                var targetPerms = isAdmin ? allAiPerms : staffPerms;

                foreach (var menu in targetMenus)
                {
                    var rm = await context.RoleMenus
                        .IgnoreQueryFilters()
                        .FirstOrDefaultAsync(x => x.RoleId == role.Id && x.MenuId == menu.Id, cancellationToken);

                    if (rm == null)
                    {
                        context.RoleMenus.Add(new RoleMenu
                        {
                            RoleId = role.Id,
                            MenuId = menu.Id,
                            CreatedAt = now,
                            IsDeleted = false
                        });
                    }
                    else if (rm.IsDeleted)
                    {
                        rm.IsDeleted = false;
                        rm.UpdatedAt = now;
                    }
                }

                foreach (var perm in targetPerms)
                {
                    var rp = await context.RolePermissions
                        .IgnoreQueryFilters()
                        .FirstOrDefaultAsync(x => x.RoleId == role.Id && x.PermissionId == perm.Id, cancellationToken);

                    if (rp == null)
                    {
                        context.RolePermissions.Add(new RolePermission
                        {
                            RoleId = role.Id,
                            PermissionId = perm.Id,
                            CreatedAt = now,
                            IsDeleted = false
                        });
                    }
                    else if (rp.IsDeleted)
                    {
                        rp.IsDeleted = false;
                        rp.UpdatedAt = now;
                    }
                }

                // Ensure Manager & Officer do NOT retain Admin-only AI_TOKEN_USAGE access
                if (!isAdmin)
                {
                    var nonAdminTokenMenu = await context.RoleMenus
                        .IgnoreQueryFilters()
                        .FirstOrDefaultAsync(x => x.RoleId == role.Id && x.MenuId == tokenUsageMenu.Id && !x.IsDeleted, cancellationToken);
                    if (nonAdminTokenMenu != null)
                    {
                        nonAdminTokenMenu.IsDeleted = true;
                        nonAdminTokenMenu.UpdatedAt = now;
                    }

                    var nonAdminTokenPerm = await context.RolePermissions
                        .IgnoreQueryFilters()
                        .FirstOrDefaultAsync(x => x.RoleId == role.Id && x.PermissionId == tokenUsagePerm.Id && !x.IsDeleted, cancellationToken);
                    if (nonAdminTokenPerm != null)
                    {
                        nonAdminTokenPerm.IsDeleted = true;
                        nonAdminTokenPerm.UpdatedAt = now;
                    }
                }
            }
            else if (rKey == "CUSTOMER")
            {
                // Explicitly ensure CUSTOMER role has NO AI menus or permissions
                var aiMenuIds = allAiMenus.Select(m => m.Id).ToList();
                var aiPermIds = allAiPerms.Select(p => p.Id).ToList();

                var custMenus = await context.RoleMenus
                    .IgnoreQueryFilters()
                    .Where(rm => rm.RoleId == role.Id && aiMenuIds.Contains(rm.MenuId) && !rm.IsDeleted)
                    .ToListAsync(cancellationToken);
                foreach (var cm in custMenus)
                {
                    cm.IsDeleted = true;
                    cm.UpdatedAt = now;
                }

                var custPerms = await context.RolePermissions
                    .IgnoreQueryFilters()
                    .Where(rp => rp.RoleId == role.Id && aiPermIds.Contains(rp.PermissionId) && !rp.IsDeleted)
                    .ToListAsync(cancellationToken);
                foreach (var cp in custPerms)
                {
                    cp.IsDeleted = true;
                    cp.UpdatedAt = now;
                }
            }
        }

        await context.SaveChangesAsync(cancellationToken);
    }

    private static async Task EnsureLatePaymentModuleAsync(
        ApplicationDbContext context,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;

        // 1. Ensure SCHEDULE_DUE status exists
        var dueStatus = await context.Statuses
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(s => s.Key == "SCHEDULE_DUE", cancellationToken);

        if (dueStatus == null)
        {
            context.Statuses.Add(new Status
            {
                Category = "RepaymentSchedule",
                Name = "Due",
                Key = "SCHEDULE_DUE",
                Description = "Installment has reached its due date and is within the grace period.",
                SortOrder = 5,
                IsActive = true,
                CreatedAt = now,
                IsDeleted = false
            });
            await context.SaveChangesAsync(cancellationToken);
        }

        // 2. Seed default LatePaymentPolicy if none exist yet
        var hasAnyPolicy = await context.LatePaymentPolicies
            .IgnoreQueryFilters()
            .AnyAsync(p => !p.IsDeleted, cancellationToken);

        if (!hasAnyPolicy)
        {
            context.LatePaymentPolicies.Add(new LatePaymentPolicy
            {
                PolicyName = "Standard 7-Day Grace Late Payment Policy",
                GracePeriodDays = 7,
                InitialPenaltyPercentage = 2.00m,
                MonthlyPenaltyPercentage = 0.50m,
                InitialPenaltyFrequency = "OncePerInstallment",
                MonthlyPenaltyFrequency = "OncePerOverdueMonth",
                IsCompounding = false,
                IsActive = true,
                EffectiveFrom = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
                EffectiveTo = null,
                CreatedAt = now,
                IsDeleted = false
            });
            await context.SaveChangesAsync(cancellationToken);
        }

        // 3. Find Repayment Management parent menu
        var repaymentParentMenu = await context.Menus
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(m => m.Key == "REPAYMENT_MANAGEMENT" && !m.IsDeleted, cancellationToken);

        if (repaymentParentMenu == null)
        {
            repaymentParentMenu = new Menu
            {
                Key = "REPAYMENT_MANAGEMENT",
                Name = "Repayment Management",
                Route = null,
                Icon = "credit-card",
                ParentMenuId = null,
                DisplayOrder = 6,
                IsActive = true,
                IsDeleted = false,
                CreatedAt = now
            };
            context.Menus.Add(repaymentParentMenu);
            await context.SaveChangesAsync(cancellationToken);
        }

        var policyMenu = await UpsertChildMenuAsync(
            context,
            key: "LATE_PAYMENT_POLICIES",
            name: "Late Payment Policies",
            route: "/late-payment-policies",
            icon: "settings",
            parentId: repaymentParentMenu.Id,
            displayOrder: 5,
            now: now,
            cancellationToken: cancellationToken);

        var penaltyMenu = await UpsertChildMenuAsync(
            context,
            key: "OVERDUE_PENALTIES",
            name: "Overdue & Penalties",
            route: "/overdue-penalties",
            icon: "bell",
            parentId: repaymentParentMenu.Id,
            displayOrder: 6,
            now: now,
            cancellationToken: cancellationToken);

        // 4. Permissions
        var policyViewPerm = await UpsertPermissionAsync(
            context,
            key: "LATE_POLICY_VIEW",
            name: "View Late Payment Policies",
            description: "View configurable late payment grace period and penalty percentage policies.",
            menuId: policyMenu.Id,
            now: now,
            cancellationToken: cancellationToken);

        var policyManagePerm = await UpsertPermissionAsync(
            context,
            key: "LATE_POLICY_MANAGE",
            name: "Manage Late Payment Policies",
            description: "Create, modify, enable, and disable late payment policies.",
            menuId: policyMenu.Id,
            now: now,
            cancellationToken: cancellationToken);

        var penaltyViewPerm = await UpsertPermissionAsync(
            context,
            key: "PENALTY_VIEW",
            name: "View Overdue & Penalties",
            description: "View overdue installments, penalty breakdown, and penalty transaction history.",
            menuId: penaltyMenu.Id,
            now: now,
            cancellationToken: cancellationToken);

        var penaltyWaivePerm = await UpsertPermissionAsync(
            context,
            key: "PENALTY_WAIVE",
            name: "Waive Loan Penalties",
            description: "Authorize and record penalty fee waivers with mandatory reason.",
            menuId: penaltyMenu.Id,
            now: now,
            cancellationToken: cancellationToken);

        var penaltyProcessPerm = await UpsertPermissionAsync(
            context,
            key: "PENALTY_PROCESS",
            name: "Run Penalty Processing",
            description: "Manually trigger the automated overdue penalty calculation sweep.",
            menuId: penaltyMenu.Id,
            now: now,
            cancellationToken: cancellationToken);

        // 5. Assign role menus and permissions
        var allRoles = await context.Roles
            .IgnoreQueryFilters()
            .Where(r => !r.IsDeleted && r.IsActive)
            .ToListAsync(cancellationToken);

        foreach (var role in allRoles)
        {
            var rKey = role.Key.Trim().ToUpperInvariant();
            List<Menu> targetMenus = new();
            List<Permission> targetPerms = new();

            if (rKey == "ADMIN")
            {
                targetMenus.AddRange(new[] { repaymentParentMenu, policyMenu, penaltyMenu });
                targetPerms.AddRange(new[] { policyViewPerm, policyManagePerm, penaltyViewPerm, penaltyWaivePerm, penaltyProcessPerm });
            }
            else if (rKey == "MANAGER")
            {
                targetMenus.AddRange(new[] { repaymentParentMenu, policyMenu, penaltyMenu });
                targetPerms.AddRange(new[] { policyViewPerm, policyManagePerm, penaltyViewPerm, penaltyWaivePerm });
            }
            else if (rKey == "OFFICER" || rKey == "LOAN_OFFICER" || rKey == "CUSTOMER")
            {
                targetMenus.AddRange(new[] { repaymentParentMenu, penaltyMenu });
                targetPerms.Add(penaltyViewPerm);
            }

            foreach (var menu in targetMenus)
            {
                var rm = await context.RoleMenus
                    .IgnoreQueryFilters()
                    .FirstOrDefaultAsync(x => x.RoleId == role.Id && x.MenuId == menu.Id, cancellationToken);

                if (rm == null)
                {
                    context.RoleMenus.Add(new RoleMenu
                    {
                        RoleId = role.Id,
                        MenuId = menu.Id,
                        CreatedAt = now,
                        IsDeleted = false
                    });
                }
                else if (rm.IsDeleted)
                {
                    rm.IsDeleted = false;
                    rm.UpdatedAt = now;
                }
            }

            foreach (var perm in targetPerms)
            {
                var rp = await context.RolePermissions
                    .IgnoreQueryFilters()
                    .FirstOrDefaultAsync(x => x.RoleId == role.Id && x.PermissionId == perm.Id, cancellationToken);

                if (rp == null)
                {
                    context.RolePermissions.Add(new RolePermission
                    {
                        RoleId = role.Id,
                        PermissionId = perm.Id,
                        CreatedAt = now,
                        IsDeleted = false
                    });
                }
                else if (rp.IsDeleted)
                {
                    rp.IsDeleted = false;
                    rp.UpdatedAt = now;
                }
            }
        }

        await context.SaveChangesAsync(cancellationToken);
    }

    private static async Task<Menu> UpsertChildMenuAsync(
        ApplicationDbContext context,
        string key,
        string name,
        string route,
        string icon,
        int parentId,
        int displayOrder,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var menu = await context.Menus
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(m => m.Key == key, cancellationToken);

        if (menu == null)
        {
            menu = new Menu
            {
                Key = key,
                Name = name,
                Route = route,
                Icon = icon,
                ParentMenuId = parentId,
                DisplayOrder = displayOrder,
                IsActive = true,
                IsDeleted = false,
                CreatedAt = now
            };
            context.Menus.Add(menu);
            await context.SaveChangesAsync(cancellationToken);
        }
        else
        {
            menu.Name = name;
            menu.Route = route;
            menu.Icon = icon;
            menu.ParentMenuId = parentId;
            menu.DisplayOrder = displayOrder;
            menu.IsActive = true;
            menu.IsDeleted = false;
            menu.UpdatedAt = now;
            await context.SaveChangesAsync(cancellationToken);
        }

        return menu;
    }

    private static async Task<Permission> UpsertPermissionAsync(
        ApplicationDbContext context,
        string key,
        string name,
        string description,
        int menuId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var perm = await context.Permissions
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(p => p.Key == key, cancellationToken);

        if (perm == null)
        {
            perm = new Permission
            {
                Key = key,
                Name = name,
                Description = description,
                MenuId = menuId,
                IsActive = true,
                IsDeleted = false,
                CreatedAt = now
            };
            context.Permissions.Add(perm);
            await context.SaveChangesAsync(cancellationToken);
        }
        else
        {
            perm.Name = name;
            perm.Description = description;
            perm.MenuId = menuId;
            perm.IsActive = true;
            perm.IsDeleted = false;
            perm.UpdatedAt = now;
            await context.SaveChangesAsync(cancellationToken);
        }

        return perm;
    }
}
