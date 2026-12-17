import type { AuthenticatedRequest } from '../../authentication/authentication';
import type { SpaceAccessService } from '../../spaces/application/space-access.service';
import type { CategoryConfigurationsService } from '../application/category-configurations.service';
import { SpaceBudgetsController } from './space-budgets.controller';
it.each(['preview', 'confirm'] as const)(
  'checks write access before %s',
  async (method) => {
    const reviseBudget = jest.fn();
    const requireWriteAccess = jest.fn().mockRejectedValue(new Error('denied'));
    const controller = new SpaceBudgetsController(
      { reviseBudget } as unknown as CategoryConfigurationsService,
      { requireWriteAccess } as unknown as SpaceAccessService,
    );
    await expect(
      controller[method](
        authenticatedRequest('7'),
        { spaceId: '10', categoryId: '42' },
        {
          action: 'skip',
          originalMonth: '2026-01',
          token: '',
          confirmCombined: false,
        },
      ),
    ).rejects.toThrow('denied');
    expect(requireWriteAccess).toHaveBeenCalledWith('7', '10');
    expect(reviseBudget).not.toHaveBeenCalled();
  },
);
function authenticatedRequest(userId: string): AuthenticatedRequest {
  return { authenticatedUserId: userId } as AuthenticatedRequest;
}
