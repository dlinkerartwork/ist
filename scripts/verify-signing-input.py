"""Validate that a reviewed audit belongs to the exact successful main build."""
import argparse,json,os,re,subprocess
from pathlib import Path

def api(path):
    return json.loads(subprocess.check_output(["gh","api",path],text=True))

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--build",required=True);p.add_argument("--audit",required=True)
    p.add_argument("--commit",required=True)
    a=p.parse_args()
    if not re.fullmatch(r"[0-9]+",a.build) or not re.fullmatch(r"[0-9]+",a.audit) or not re.fullmatch(r"[0-9a-f]{40}",a.commit):
        raise ValueError("Invalid signing input")
    repo=os.environ["GITHUB_REPOSITORY"]
    def run(i,path):
        r=api("repos/"+repo+"/actions/runs/"+i)
        if r["path"].split("@")[0]!=path or r["head_branch"]!="main" or r["status"]!="completed" or r["conclusion"]!="success" or r["head_sha"]!=a.commit or r["event"] not in ("push","workflow_dispatch"):
            raise ValueError("Expected successful trusted main workflow: "+path)
        return r
    run(a.build,".github/workflows/global-installers.yml")
    run(a.audit,".github/workflows/installer-security-audit.yml")
    report=json.loads(Path("audit-report/review.json").read_text(encoding="utf-8"))
    if report.get("build_run")!=a.build or report.get("source_commit")!=a.commit or report.get("scan")!="no-detection":
        raise ValueError("Audit does not match source build and commit")
    print("Matched successful main build and security scan; human review remains mandatory.")

if __name__=="__main__":
    main()
