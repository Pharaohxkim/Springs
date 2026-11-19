import type { Story } from '@ladle/react';
import { ToastProvider, TooltipPrivider } from './index';

export const StoryWrapper: Story = (props) => (
    <TooltipPrivider>
        <ToastProvider>
            <div>{props.children}</div>
        </ToastProvider>
    </TooltipPrivider>
);