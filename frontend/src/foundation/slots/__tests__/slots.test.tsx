import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as PermissionModule from '@/foundation/permissions';

vi.mock('@/foundation/permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof PermissionModule>();
  return {
    ...actual,
    useMyPermissions: vi.fn(() => ({ data: [], isLoading: false })),
  };
});

import { useMyPermissions } from '@/foundation/permissions';
import type { Permission } from '@/foundation/permissions';
import { DetailSlots } from '../components/DetailSlots';
import {
  registerDetailAction,
  registerDetailSection,
  registerDetailTab,
  __resetDetailSlotsForTests,
} from '../registry';

const useMyPermissionsMock = useMyPermissions as unknown as ReturnType<typeof vi.fn>;

function grant(...permissions: Permission[]): void {
  useMyPermissionsMock.mockReturnValue({
    data: permissions.map((permission_code) => ({ permission_code })),
    isLoading: false,
  });
}

function denyAll(): void {
  useMyPermissionsMock.mockReturnValue({ data: [], isLoading: false });
}

describe('DetailSlots', () => {
  beforeEach(() => {
    __resetDetailSlotsForTests();
    denyAll();
  });

  it('renders nothing when there are no contributions', () => {
    const { container } = render(<DetailSlots entity="student" entityId="s-1" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders a registered section and removes it after reset', () => {
    registerDetailSection({
      entity: 'student',
      domain: 'demo',
      order: 100,
      component: () => <div>Section body</div>,
    });
    const first = render(<DetailSlots entity="student" entityId="s-1" />);
    expect(screen.getByText('Section body')).toBeInTheDocument();
    first.unmount();

    __resetDetailSlotsForTests();
    const second = render(<DetailSlots entity="student" entityId="s-1" />);
    expect(screen.queryByText('Section body')).not.toBeInTheDocument();
    expect(second.container.firstChild).toBeNull();
  });

  it('renders sections in ascending order', () => {
    registerDetailSection({
      entity: 'student',
      domain: 'b',
      order: 200,
      component: () => <div>second</div>,
    });
    registerDetailSection({
      entity: 'student',
      domain: 'a',
      order: 100,
      component: () => <div>first</div>,
    });
    render(<DetailSlots entity="student" entityId="s-1" />);
    const first = screen.getByText('first');
    const second = screen.getByText('second');
    expect(first.compareDocumentPosition(second)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('renders a registered tab and switches panel content on click', async () => {
    registerDetailTab({
      entity: 'student',
      domain: 'finance',
      tabId: 'statement',
      label: 'Fee statement',
      order: 100,
      component: () => <div>Statement content</div>,
    });
    registerDetailTab({
      entity: 'student',
      domain: 'attendance',
      tabId: 'attendance',
      label: 'Attendance',
      order: 200,
      component: () => <div>Attendance content</div>,
    });
    render(<DetailSlots entity="student" entityId="s-1" />);
    expect(screen.getByText('Statement content')).toBeInTheDocument();
    expect(screen.queryByText('Attendance content')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Attendance' }));
    expect(screen.getByText('Attendance content')).toBeInTheDocument();
  });

  it('renders a registered simple action as a button', () => {
    const onClick = vi.fn();
    registerDetailAction({
      entity: 'student',
      domain: 'finance',
      actionId: 'print-statement',
      label: 'Print statement',
      order: 100,
      onClick,
    });
    render(<DetailSlots entity="student" entityId="s-1" />);
    const button = screen.getByRole('button', { name: 'Print statement' });
    button.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls.at(0)?.[0]).toMatchObject({
      entity: 'student',
      entityId: 's-1',
    });
  });

  it('hides a contribution the caller lacks permission for', () => {
    registerDetailSection({
      entity: 'student',
      domain: 'finance',
      order: 100,
      permission: 'finance.invoice.read',
      component: () => <div>Invoices</div>,
    });
    denyAll();
    const { container } = render(<DetailSlots entity="student" entityId="s-1" />);
    expect(screen.queryByText('Invoices')).not.toBeInTheDocument();
    expect(container.firstChild).toBeNull();

    grant('finance.invoice.read');
    render(<DetailSlots entity="student" entityId="s-1" />);
    expect(screen.getByText('Invoices')).toBeInTheDocument();
  });

  it('is idempotent on repeated registration', () => {
    const Component = () => <div>only one</div>;
    registerDetailSection({
      entity: 'student',
      domain: 'demo',
      order: 100,
      component: Component,
    });
    registerDetailSection({
      entity: 'student',
      domain: 'demo',
      order: 100,
      component: Component,
    });
    render(<DetailSlots entity="student" entityId="s-1" />);
    expect(screen.getAllByText('only one')).toHaveLength(1);
  });
});
