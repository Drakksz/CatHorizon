// Static decompilation of bounded vault-format functions only.
// @category CatHorizon
import ghidra.app.script.GhidraScript;
import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileResults;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Function;
import ghidra.program.model.symbol.Reference;
import java.io.File;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;

public class VaultFocus extends GhidraScript {
    public void run() throws Exception {
        File output = new File(getScriptArgs()[0]);
        output.mkdirs();
        DecompInterface decompiler = new DecompInterface();
        decompiler.openProgram(currentProgram);
        LinkedHashSet<Function> roots = new LinkedHashSet<>();
        long[] addresses = {0x14005c6e0L, 0x14005c380L, 0x140058520L,
                           0x140059e60L, 0x140054730L};
        for (long value : addresses) {
            Function function = getFunctionContaining(toAddr(value));
            if (function != null) roots.add(function);
        }
        LinkedHashSet<Function> selected = new LinkedHashSet<>(roots);
        for (Function root : roots) {
            for (Function called : root.getCalledFunctions(monitor)) {
                long value = called.getEntryPoint().getOffset();
                if (!called.isExternal() && value >= 0x14003b000L &&
                    value < 0x140060000L && selected.size() < 28) selected.add(called);
            }
        }
        try (PrintWriter index = new PrintWriter(new File(output, "index.txt"), StandardCharsets.UTF_8)) {
            index.println("Static Ghidra decompilation; no target execution.");
            for (Function function : selected) {
                monitor.checkCancelled();
                String name = function.getEntryPoint().toString();
                index.println("FUNCTION " + name + " " + function.getName() +
                              " size=" + function.getBody().getNumAddresses());
                for (Function called : function.getCalledFunctions(monitor))
                    index.println("  CALL " + called.getEntryPoint() + " " + called.getName());
                DecompileResults result = decompiler.decompileFunction(function, 45, monitor);
                if (result.decompileCompleted()) {
                    try (PrintWriter writer = new PrintWriter(new File(output, name + ".c"), StandardCharsets.UTF_8)) {
                        writer.println("/* Decompiled static evidence; not original source. */");
                        writer.print(result.getDecompiledFunction().getC());
                    }
                } else index.println("  INCOMPLETE " + result.getErrorMessage());
                index.flush();
            }
        }
        decompiler.dispose();
        println("VAULT_FOCUS_COMPLETE functions=" + selected.size());
    }
}
