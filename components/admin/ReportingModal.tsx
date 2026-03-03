import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ReportBuilder } from "./ReportBuilder";

interface ReportingModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function ReportingModal({ isOpen, onClose }: ReportingModalProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl p-0 bg-transparent border-0 shadow-none">
                <div className="bg-background rounded-xl shadow-lg border">
                    <ReportBuilder />
                </div>
            </DialogContent>
        </Dialog>
    );
}
