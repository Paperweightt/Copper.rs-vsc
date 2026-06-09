import * as vscode from "vscode";
import * as fs from "fs";
import * as path from "path";

interface ProjectMeta {
  rootPath: string;
  name: string;
  uuid: string;
}

interface MojangPaths {
  bp: string;
  rp: string;
}

export function activate(context: vscode.ExtensionContext) {
  const bundledMcbePath = path.join(context.extensionPath, "bin", "cu.exe");

  function executeBinaryProcess(
    taskName: string,
    program: string,
    args: string[],
  ): void {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders) {
      vscode.window.showErrorMessage("No workspace open!");
      return;
    }

    const execution = new vscode.ProcessExecution(program, args, {
      cwd: workspaceFolders[0].uri.fsPath,
    });

    const task = new vscode.Task(
      { type: "cu-task", task: taskName },
      workspaceFolders[0],
      taskName,
      "Copper.rs Toolset",
      execution,
    );

    task.presentationOptions = {
      reveal: vscode.TaskRevealKind.Always,
      panel: vscode.TaskPanelKind.Shared,
      clear: true,
      showReuseMessage: false,
    };

    vscode.tasks.executeTask(task);
  }

  function getProjectMeta(rootUri: vscode.Uri): ProjectMeta | null {
    const systemPath = rootUri.fsPath;
    let name = path.basename(systemPath);
    let uuid = "";

    try {
      const manifestPath = path.join(systemPath, "manifest.json");

      if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        if (manifest?.header?.uuid) {
          uuid = manifest.header.uuid;
        }
        if (manifest?.header?.name) {
          name = manifest.header.name;
        }
      }
    } catch (e) {
      vscode.window.showWarningMessage(
        "Could not parse manifest UUIDs, using default values.",
      );
    }

    return { rootPath: systemPath, name, uuid };
  }

  function getMojangPaths(meta: ProjectMeta): MojangPaths {
    const userProfile = process.env.USERPROFILE || "";
    const mojangBase = path.join(
      userProfile,
      "AppData",
      "Roaming",
      "Minecraft Bedrock",
      "Users",
      "Shared",
      "games",
      "com.mojang",
    );
    return {
      bp: path.join(
        mojangBase,
        "development_behavior_packs",
        `${meta.name}_${meta.uuid}`,
      ),
      rp: path.join(
        mojangBase,
        "development_resource_packs",
        `${meta.name}_${meta.uuid}`,
      ),
    };
  }

  context.subscriptions.push(
    vscode.commands.registerCommand("cu.linkAsBP", (uri: vscode.Uri) => {
      if (!uri) return;

      const meta = getProjectMeta(uri);

      if (!meta) return;

      const paths = getMojangPaths(meta);
      const folderName = path.basename(uri.fsPath);

      executeBinaryProcess(`Link as BP: ${folderName}`, bundledMcbePath, [
        "link",
        "-i",
        uri.fsPath,
        "-o",
        paths.bp,
      ]);
    }),

    vscode.commands.registerCommand("cu.linkAsRP", (uri: vscode.Uri) => {
      if (!uri) return;

      const meta = getProjectMeta(uri);

      if (!meta) return;

      const paths = getMojangPaths(meta).rp;
      const folderName = path.basename(uri.fsPath);

      executeBinaryProcess(`Link as RP: ${folderName}`, bundledMcbePath, [
        "link",
        "-i",
        uri.fsPath,
        "-o",
        paths,
      ]);
    }),
  );
}

export function deactivate() {}
