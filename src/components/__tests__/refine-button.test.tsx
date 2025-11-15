import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RefineButton } from '../refine-button';
import { RefinementRequest, RefinementProgress } from '@/ai/types';

import { vi } from 'vitest';

// Mock the UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, className, ...props }: any) => (
    <button 
      onClick={onClick} 
      disabled={disabled} 
      className={className}
      data-testid="button"
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, onOpenChange }: any) => (
    <div data-testid="dialog" data-open={open || false}>
      {children}
    </div>
  ),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <h2 data-testid="dialog-title">{children}</h2>,
  DialogTrigger: ({ children }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, placeholder, disabled, ...props }: any) => (
    <textarea
      onChange={onChange}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      data-testid="textarea"
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => (
    <label htmlFor={htmlFor} data-testid="label">{children}</label>
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, disabled, ...props }: any) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      disabled={disabled}
      data-testid="checkbox"
      {...props}
    />
  ),
}));

describe('RefineButton', () => {
  const mockOnRefine = vi.fn();
  
  const defaultProps = {
    contentId: 'story-1',
    contentType: 'user-story' as const,
    onRefine: mockOnRefine,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = render(<RefineButton {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders with correct props', () => {
    const { container } = render(<RefineButton {...defaultProps} />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders with task content type', () => {
    const { container } = render(<RefineButton {...defaultProps} contentType="task" />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders with disabled state', () => {
    const { container } = render(<RefineButton {...defaultProps} disabled={true} />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders with progress state', () => {
    const progress: RefinementProgress = {
      status: 'processing',
      progress: 50,
      message: 'Refining content...'
    };
    
    const { container } = render(<RefineButton {...defaultProps} progress={progress} />);
    expect(container.firstChild).toBeTruthy();
  });
});