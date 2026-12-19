from __future__ import annotations

import argparse
import os
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.actions.models import SafetyAction
from app.assurance.models import Audit, AuditFinding, SafetyPerformanceIndicator, SPIMeasurement
from app.audit.models import AuditLog
from app.change_management.models import ChangeHazardLink, ChangeRequest
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.enums import Role
from app.core.models import AppSetting
from app.core.security import hash_password
from app.hazards.models import Hazard
from app.promotion.models import SafetyBulletin, SafetyCampaign, TrainingRecord
from app.reporting.models import ReportHazardLink, SafetyReport
from app.risk.models import RiskAcceptance, RiskAssessment
from app.users.models import Department, Location, User

DEMO_PASSWORD = os.getenv("DEMO_PASSWORD")
NOW = datetime.now(timezone.utc)


def days_ago(days: int) -> datetime:
    return NOW - timedelta(days=days)


def month_period(offset: int) -> str:
    current = date.today().replace(day=1)
    for _ in range(offset):
        current = (current - timedelta(days=1)).replace(day=1)
    return current.strftime("%Y-%m")


def get_department(db: Session, code: str) -> Department:
    department = db.scalar(select(Department).where(Department.code == code))
    if not department:
        raise RuntimeError(f"Department {code} is missing")
    return department


def get_user(db: Session, email: str) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise RuntimeError(f"Seed user {email} is missing")
    return user


def ensure_configuration(db: Session) -> None:
    departments = [
        ("SAF", "Safety & Quality", "Safety management, quality and SMS administration"),
        ("BASE", "Base Maintenance", "Heavy maintenance, inspections and hangar operations"),
        ("LINE", "Line Maintenance", "Airport line maintenance station"),
        ("COMP", "Component Maintenance", "Component workshop and repair operations"),
        ("COMPL", "Compliance", "Compliance monitoring and internal audit"),
        ("TRNG", "Training", "Competency and safety training"),
        ("EXEC", "Executive Office", "Accountable executive and organizational administration"),
    ]
    for code, name, description in departments:
        if not db.scalar(select(Department).where(Department.code == code)):
            db.add(Department(code=code, name=name, description=description))

    locations = [
        ("HGR", "Main Maintenance Hangar", "hangar", "Primary base maintenance hangar"),
        ("LINE", "Airport Line Maintenance Station", "line_station", "Airside line maintenance operations"),
        ("CSH", "Component Maintenance Shop", "component_shop", "Component repair and stores area"),
    ]
    for code, name, location_type, description in locations:
        if not db.scalar(select(Location).where(Location.code == code)):
            db.add(Location(code=code, name=name, location_type=location_type, description=description))
    db.flush()


def ensure_user(
    db: Session,
    email: str,
    full_name: str,
    role: str,
    department_code: str,
    is_demo: bool,
    password: str,
) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user:
        return user
    department = get_department(db, department_code)
    user = User(
        email=email,
        full_name=full_name,
        hashed_password=hash_password(password),
        role=role,
        department_id=department.id,
        is_active=True,
        is_demo=is_demo,
    )
    db.add(user)
    db.flush()
    return user


def ensure_demo_users(db: Session) -> dict[str, User]:
    people = [
        ("admin@nilesky.demo", "Omar El-Sayed", Role.ACCOUNTABLE_MANAGER, "EXEC"),
        ("safety.manager@nilesky.demo", "Nour Hassan", Role.SAFETY_MANAGER, "SAF"),
        ("safety.officer@nilesky.demo", "Karim Mostafa", Role.SAFETY_OFFICER, "SAF"),
        ("maintenance.manager@nilesky.demo", "Ahmed Fathy", Role.MAINTENANCE_MANAGER, "BASE"),
        ("supervisor.line@nilesky.demo", "Mahmoud Adel", Role.DEPARTMENT_SUPERVISOR, "LINE"),
        ("compliance@nilesky.demo", "Salma Ibrahim", Role.COMPLIANCE_MANAGER, "COMPL"),
        ("training@nilesky.demo", "Hoda Kamal", Role.TRAINING_MANAGER, "TRNG"),
        ("technician@nilesky.demo", "Youssef Samir", Role.TECHNICIAN, "BASE"),
        ("component.tech@nilesky.demo", "Mariam Fouad", Role.TECHNICIAN, "COMP"),
        ("line.tech@nilesky.demo", "Tarek Nabil", Role.TECHNICIAN, "LINE"),
        ("auditor@nilesky.demo", "Heba Mansour", Role.AUDITOR, "COMPL"),
    ]
    for email, name, role, department_code in people:
        ensure_user(db, email, name, role.value, department_code, True, DEMO_PASSWORD)
    return {
        "admin": get_user(db, "admin@nilesky.demo"),
        "safety_manager": get_user(db, "safety.manager@nilesky.demo"),
        "safety_officer": get_user(db, "safety.officer@nilesky.demo"),
        "maintenance_manager": get_user(db, "maintenance.manager@nilesky.demo"),
        "supervisor": get_user(db, "supervisor.line@nilesky.demo"),
        "compliance": get_user(db, "compliance@nilesky.demo"),
        "training": get_user(db, "training@nilesky.demo"),
        "technician": get_user(db, "technician@nilesky.demo"),
        "component_tech": get_user(db, "component.tech@nilesky.demo"),
        "line_tech": get_user(db, "line.tech@nilesky.demo"),
        "auditor": get_user(db, "auditor@nilesky.demo"),
    }


def ensure_initial_admin(db: Session) -> User:
    return ensure_user(
        db,
        settings.initial_admin_email,
        "Initial Administrator",
        Role.ACCOUNTABLE_MANAGER.value,
        "EXEC",
        False,
        settings.initial_admin_password,
    )


def set_mode(db: Session, mode: str) -> None:
    setting = db.get(AppSetting, "data_mode")
    if setting:
        setting.value = mode
    else:
        db.add(AppSetting(key="data_mode", value=mode))


OPERATIONAL_MODELS = (
    SafetyReport,
    Hazard,
    SafetyAction,
    ChangeRequest,
    SafetyPerformanceIndicator,
    Audit,
    SafetyBulletin,
    SafetyCampaign,
    TrainingRecord,
)


def operational_count(db: Session) -> int:
    return sum(
        db.scalar(select(func.count()).select_from(model)) or 0
        for model in OPERATIONAL_MODELS
    )


def create_demo_records(db: Session) -> None:
    people = ensure_demo_users(db)
    base = get_department(db, "BASE")
    line = get_department(db, "LINE")
    comp = get_department(db, "COMP")
    hgr = db.scalar(select(Location).where(Location.code == "HGR"))
    line_loc = db.scalar(select(Location).where(Location.code == "LINE"))
    csh = db.scalar(select(Location).where(Location.code == "CSH"))

    # ---------------- Safety reports ----------------
    reports = {}
    report_specs = [
        (
            "R1", "FOD discovered in hangar bay after overnight shift",
            "A metal washer and two cable ties were found on the hangar floor close to a maintenance stand during the post-shift bay inspection. The items were removed and quarantined. The finding suggests the end-of-task tool and materials check was not consistently completed.",
            "fod", base, hgr, False, people["technician"], "classified",
            "hazard_indication", people["safety_manager"],
            "Classification accepted. The finding indicates a FOD control weakness. Linked to the FOD hazard for risk assessment.", 118,
        ),
        (
            "R2", "Torque wrench found outside calibration interval",
            "A torque wrench in the shared tool cabinet was identified with a calibration label that expired two months ago. The tool was immediately removed from service. It is not yet possible to confirm whether the tool was used on a task since expiry.",
            "tool_control", base, hgr, True, people["technician"], "classified",
            "hazard_indication", people["safety_officer"],
            "Confidential report accepted. Potential calibration-control weakness linked to the tool control hazard.", 95,
        ),
        (
            "R3", "Hydraulic fluid spill near aircraft during servicing",
            "Approximately one litre of hydraulic fluid leaked onto the apron during a servicing task. The area was cordoned and absorbent material was applied. Slip exposure existed for several minutes before the spill was identified.",
            "occurrence", line, line_loc, False, people["line_tech"], "under_review",
            None, people["safety_officer"], None, 20,
        ),
        (
            "R4", "Missing tool identified during shadow-board check",
            "A 10 mm combination wrench was missing from the shadow board at the end of the shift. It was found in a tool bag approximately forty minutes later. The tool control log had not been updated when the tool was issued.",
            "tool_control", base, hgr, False, people["technician"], "classified",
            "hazard_indication", people["safety_manager"],
            "Tool control process weakness confirmed. Linked to the torque tool and tool accountability hazard.", 60,
        ),
        (
            "R5", "Schedule pressure observed during overnight check",
            "Several technicians reported that the overnight check was compressed because an aircraft was returned to service earlier than planned. They described skipping informal discussion of task sequencing to save time. No specific error occurred, but the conditions increased the chance of a human-performance error.",
            "human_factors", line, line_loc, True, people["supervisor"], "submitted",
            None, None, None, 3,
        ),
        (
            "R6", "Incorrect part tag found at receiving inspection",
            "A component received into stores carried a part tag with the wrong serial number. The discrepancy was found during the independent receiving check before the component was released to the workshop. The component was quarantined.",
            "maintenance_error", comp, csh, False, people["component_tech"], "classified",
            "hazard_indication", people["safety_manager"],
            "Receiving verification weakness accepted. Linked to the part identification hazard.", 38,
        ),
        (
            "R7", "Inadequate lighting reported in component shop",
            "Two technicians reported that the workbench lighting in the component shop creates shadows over small components. A task was paused and moved to a brighter bench. The concern is repeated during the late shift.",
            "hazard", comp, csh, False, people["component_tech"], "submitted",
            None, None, None, 2,
        ),
    ]
    for key, title, description, category, department, location, confidential, reporter, status, disposition, reviewer, notes, created_days in report_specs:
        report = SafetyReport(
            reference="TMP",
            title=title,
            description=description,
            category=category,
            department_id=department.id,
            location_id=location.id if location else None,
            is_confidential=confidential,
            reporter_id=reporter.id,
            status=status,
            disposition=disposition,
            reviewer_id=reviewer.id if reviewer else None,
            review_notes=notes,
            reviewed_at=days_ago(created_days - 2) if reviewer and status in ("classified", "closed") else None,
            created_at=days_ago(created_days),
            updated_at=days_ago(max(created_days - 2, 0)),
            is_demo=True,
        )
        db.add(report)
        db.flush()
        report.reference = f"RPT-{report.created_at.year}-{report.id:04d}"
        reports[key] = report

    # ---------------- Hazards ----------------
    hazards = {}
    hazard_specs = [
        ("H1", "FOD contamination in the main hangar bay", "Residual foreign objects and loose materials can be left in the hangar after maintenance tasks, creating a risk of FOD ingestion or equipment damage during aircraft movement and engine runs.", "fod", base, hgr, "residual_assessed", people["safety_manager"], 120),
        ("H2", "Calibrated torque tools used outside calibration", "Tools may remain in service after their calibration interval expires, leading to incorrect torque application and potential airworthiness consequences.", "equipment", base, hgr, "mitigation_in_progress", people["safety_officer"], 94),
        ("H3", "Hydraulic fluid spill creates slip and contamination exposure", "Hydraulic fluid released during line servicing can create slip exposure for personnel and contaminate the apron environment.", "environment", line, line_loc, "mitigation_in_progress", people["safety_officer"], 19),
        ("H4", "Incorrect part identification during receiving", "A component may be accepted and released to maintenance with incorrect identification data, creating a potential installation error.", "maintenance_error", base, hgr, "closed", people["safety_manager"], 39),
        ("H5", "Insufficient task lighting in component shop", "Workbench lighting can create shadows that reduce visual detection of small defects and increase the chance of a maintenance error during component repair.", "environment", comp, csh, "under_assessment", people["safety_officer"], 70),
    ]
    for key, title, description, category, department, location, hazard_status, creator, created_days in hazard_specs:
        hazard = Hazard(
            reference="TMP",
            title=title,
            description=description,
            category=category,
            department_id=department.id,
            location_id=location.id if location else None,
            status=hazard_status,
            created_by_id=creator.id,
            created_at=days_ago(created_days),
            updated_at=days_ago(5),
            is_demo=True,
        )
        db.add(hazard)
        db.flush()
        hazard.reference = f"HAZ-{hazard.created_at.year}-{hazard.id:04d}"
        hazards[key] = hazard

    links = [
        ("R1", "H1"), ("R4", "H2"), ("R2", "H2"), ("R3", "H3"),
        ("R6", "H4"), ("R7", "H5"),
    ]
    for report_key, hazard_key in links:
        db.add(
            ReportHazardLink(
                report_id=reports[report_key].id,
                hazard_id=hazards[hazard_key].id,
                linked_by_id=people["safety_manager"].id,
                linked_at=days_ago(10),
            )
        )

    # ---------------- Risk assessments ----------------
    assessment_specs = [
        ("H1", "initial", 4, 3, people["safety_manager"], 117, "FOD is likely because multiple loose-item findings were recorded. Severity is moderate because the hangar is active and FOD could affect aircraft systems."),
        ("H1", "residual", 2, 3, people["safety_manager"], 20, "After additional receptacles, signage and revised handover checks, likelihood is reduced. Severity is unchanged because the consequences of undetected FOD remain moderate."),
        ("H2", "initial", 3, 5, people["safety_officer"], 93, "Expired calibration was found in the shared cabinet. Incorrect torque on a critical fastener could have major safety consequences."),
        ("H3", "initial", 3, 3, people["safety_officer"], 18, "A spill is possible during routine servicing. The consequence is moderate given slip exposure and apron contamination."),
        ("H4", "initial", 2, 4, people["safety_manager"], 38, "Receiving errors are unlikely because a checking step exists, but a misidentified component could have major consequences if installed."),
        ("H4", "residual", 1, 4, people["safety_manager"], 12, "Independent tag verification reduces the likelihood to rare. Severity remains major because a released incorrect part could affect airworthiness."),
        ("H5", "initial", 4, 5, people["safety_officer"], 68, "Poor lighting affects several late-shift tasks and could cause a small defect to be missed. Severity is considered catastrophic because undetected component defects can propagate to the aircraft."),
    ]
    for hazard_key, assessment_type, likelihood, severity, assessor, days, rationale in assessment_specs:
        score = likelihood * severity
        category = "low" if score <= 4 else "medium" if score <= 12 else "high"
        db.add(
            RiskAssessment(
                hazard_id=hazards[hazard_key].id,
                assessment_type=assessment_type,
                likelihood=likelihood,
                severity=severity,
                risk_score=score,
                risk_category=category,
                assessor_id=assessor.id,
                assessment_date=days_ago(days).date(),
                rationale=rationale,
                created_at=days_ago(days),
                is_demo=True,
            )
        )
    db.flush()

    residual_h4 = db.scalar(
        select(RiskAssessment).where(
            RiskAssessment.hazard_id == hazards["H4"].id,
            RiskAssessment.assessment_type == "residual",
        )
    )
    acceptance = RiskAcceptance(
        hazard_id=hazards["H4"].id,
        assessment_id=residual_h4.id,
        accepted_by_id=people["safety_manager"].id,
        justification="Residual risk is low after independent identification verification. Acceptance is subject to continued receiving checks and periodic audit.",
        accepted_at=days_ago(10),
        is_demo=True,
    )
    db.add(acceptance)
    hazards["H4"].closed_by_id = people["safety_manager"].id
    hazards["H4"].closed_at = days_ago(9)
    hazards["H4"].closure_notes = "Residual risk accepted, action verified and effectiveness confirmed during receiving checks. Hazard closed in the demonstration dataset."

    # ---------------- Safety actions ----------------
    actions = {}
    action_specs = [
        ("A1", "H1", "Reinforce FOD checks and tool accounting at shift handover", "Add a documented loose-item and tool reconciliation check to the shift handover checklist, with supervisor sign-off.", "mitigation", people["maintenance_manager"], -80, "verified", 100, people["safety_manager"], 75, "Handover checks observed during two shifts and checklist records reviewed. Effective.", 82),
        ("A2", "H1", "Install additional FOD receptacles and signage in hangar bay", "Position additional closed FOD receptacles at both hangar bays and install reminder signage at the tool crib exit.", "mitigation", people["maintenance_manager"], -45, "verified", 100, people["safety_officer"], 38, "Receptacles installed and signage confirmed during walkthrough.", 50),
        ("A3", "H2", "Quarantine uncalibrated tools and revise calibration recall process", "Quarantine all affected tooling, introduce weekly calibration recall review and assign a tool-control focal point.", "mitigation", people["technician"], 10, "evidence_submitted", 100, None, None, None, 35),
        ("A4", "H3", "Procure spill containment kits and brief line team on spill response", "Purchase two spill kits for the line station and deliver a short response briefing to all line shifts.", "mitigation", people["supervisor"], -5, "in_progress", 40, None, None, None, 12),
        ("A5", "H4", "Introduce independent part-tag verification at receiving", "Require a second person to verify part number, serial number and tag against the delivery documentation before release to stores.", "mitigation", people["maintenance_manager"], -25, "verified", 100, people["safety_manager"], 15, "Independent verification step added to receiving form and sampled records checked.", 27),
    ]
    for key, hazard_key, title, description, action_type, owner, due_offset, action_status, progress, verifier, verified_days, verification_notes, created_days in action_specs:
        action = SafetyAction(
            reference="TMP",
            hazard_id=hazards[hazard_key].id,
            title=title,
            description=description,
            action_type=action_type,
            owner_id=owner.id,
            due_date=date.today() + timedelta(days=due_offset),
            status=action_status,
            progress=progress,
            evidence_summary="Evidence recorded in the demonstration dataset." if action_status in ("verified", "evidence_submitted") else None,
            evidence_reference="Demo evidence reference" if action_status in ("verified", "evidence_submitted") else None,
            created_by_id=people["safety_officer"].id,
            verified_by_id=verifier.id if verifier else None,
            verified_at=days_ago(verified_days) if verified_days is not None else None,
            verification_notes=verification_notes,
            completed_at=days_ago(verified_days) if verified_days is not None else None,
            created_at=days_ago(created_days),
            updated_at=days_ago(1),
            is_demo=True,
        )
        db.add(action)
        db.flush()
        action.reference = f"ACT-{action.created_at.year}-{action.id:04d}"
        actions[key] = action

    # Corrective action linked to an audit finding.
    finding_one = AuditFinding(
        audit_id=0,
        description="Calibration recall list was not reconciled with the tool management system.",
        severity="high",
        status="open",
        created_at=days_ago(35),
        is_demo=True,
    )
    # The finding is attached to the audit after the audit is created below.

    # ---------------- Management of change ----------------
    changes = {}
    change_specs = [
        ("M1", "Revision of tool calibration recall process", "Replace the manual monthly recall list with a weekly reconciliation and a named tool-control focal point. Include a quarantine step for tools with expired labels.", "procedure", "Base Maintenance tool crib, calibration supplier interfaces and hangar stores.", "The change is intended to reduce the likelihood of expired calibrated tools being used. No new hazards are introduced, but implementation must include familiarization for all tool-crib staff.", people["maintenance_manager"], base, "implemented", 85),
        ("M2", "Relayout of ground support equipment parking area", "Move GSE parking bays away from the primary hangar walkway and mark dedicated charging locations. This reduces congestion near active maintenance stands.", "facility", "Main hangar ground floor, GSE stores and line maintenance interface.", "The change may reduce FOD and collision exposure but introduces a new traffic pattern. Supervisors must brief drivers and monitor the transition period.", people["maintenance_manager"], base, "submitted", 12),
        ("M3", "Component shop LED lighting upgrade", "Replace the existing workbench lighting with adjustable LED task lights and add an illumination check to the workshop opening checklist.", "facility", "Component Maintenance Shop, workbenches one to six and inspection bench.", "Improved lighting is expected to reduce visual detection errors. Installation work will occur after hours to avoid simultaneous maintenance activity.", people["safety_officer"], comp, "post_review_completed", 75),
    ]
    change_hazard = {"M1": "H2", "M2": "H1", "M3": "H5"}
    for key, title, description, change_type, affected, impact, requester, department, change_status, created_days in change_specs:
        change = ChangeRequest(
            reference="TMP",
            title=title,
            description=description,
            change_type=change_type,
            affected_areas=affected,
            safety_impact=impact,
            requested_by_id=requester.id,
            department_id=department.id,
            status=change_status,
            authorized_by_id=people["safety_manager"].id if change_status in ("authorized", "implemented", "post_review_completed") else None,
            authorization_notes="Authorized after review of the linked hazard assessment and implementation plan." if change_status in ("authorized", "implemented", "post_review_completed") else None,
            authorized_at=days_ago(created_days - 10) if change_status in ("authorized", "implemented", "post_review_completed") else None,
            implementation_notes="Implementation completed and communicated to affected teams." if change_status in ("implemented", "post_review_completed") else None,
            implemented_at=days_ago(30) if change_status in ("implemented", "post_review_completed") else None,
            post_review_notes="Post-implementation review confirmed the intended risk reduction with no new significant safety issue identified." if change_status == "post_review_completed" else None,
            post_review_date=days_ago(10).date() if change_status == "post_review_completed" else None,
            created_at=days_ago(created_days),
            updated_at=days_ago(8),
            is_demo=True,
        )
        db.add(change)
        db.flush()
        change.reference = f"MOC-{change.created_at.year}-{change.id:04d}"
        changes[key] = change
        db.add(
            ChangeHazardLink(
                change_id=change.id,
                hazard_id=hazards[change_hazard[key]].id,
                linked_by_id=requester.id,
                linked_at=days_ago(max(created_days - 2, 0)),
            )
        )

    # ---------------- SPIs ----------------
    spi_specs = [
        ("SPI-01", "Maintenance Error Rate", "Number of recorded maintenance errors per 100 completed work orders.", "(Maintenance errors / completed work orders) x 100", "errors per 100 work orders", "Maintenance information system", "monthly", people["safety_manager"], 2.0, "lower_is_better", [2.8, 2.5, 2.4, 2.1, 1.9, 1.7]),
        ("SPI-02", "FOD Findings", "Number of foreign object debris findings recorded during hangar inspections in the reporting period.", "Count of FOD findings", "findings", "Hangar inspection log", "monthly", people["maintenance_manager"], 3.0, "lower_is_better", [6, 5, 4, 4, 3, 2]),
        ("SPI-03", "Tool Control Discrepancies", "Number of tool control discrepancies identified during shadow-board and tool-crib checks.", "Count of discrepancies", "discrepancies", "Tool control records", "monthly", people["maintenance_manager"], 1.0, "lower_is_better", [4, 3, 3, 2, 2, 2]),
        ("SPI-04", "Overdue Safety Actions", "Number of safety actions past their due date and not yet verified or cancelled.", "Count of overdue actions", "actions", "NileSky SMS action register", "monthly", people["safety_manager"], 0.0, "lower_is_better", [3, 2, 2, 1, 1, 1]),
        ("SPI-05", "Repeat Hazard Rate", "Percentage of newly recorded hazards that repeat a hazard category already recorded in the previous twelve months.", "(Repeat hazards / total new hazards) x 100", "%", "Hazard register", "monthly", people["safety_manager"], 10.0, "lower_is_better", [18, 16, 15, 14, 12, 11]),
        ("SPI-06", "Safety Training Completion", "Percentage of required safety training records completed and not expired.", "(Completed valid records / required records) x 100", "%", "Training records", "monthly", people["training"], 95.0, "higher_is_better", [88, 90, 91, 93, 94, 96]),
    ]
    for code, name, definition, formula, unit, source, frequency, owner, target, direction, values in spi_specs:
        spi = SafetyPerformanceIndicator(
            code=code,
            name=name,
            definition=definition,
            formula=formula,
            unit=unit,
            data_source=source,
            frequency=frequency,
            owner_id=owner.id,
            target_value=target,
            direction=direction,
            is_active=True,
            is_demo=True,
            created_at=days_ago(200),
        )
        db.add(spi)
        db.flush()
        for index, value in enumerate(values):
            period = month_period(len(values) - 1 - index)
            if frequency == "quarterly" and index < len(values) - 2:
                continue
            db.add(
                SPIMeasurement(
                    spi_id=spi.id,
                    period=period,
                    value=value,
                    notes="Fictional demonstration measurement; not operational data.",
                    recorded_by_id=people["safety_manager"].id,
                    recorded_at=days_ago((len(values) - index) * 30),
                    is_demo=True,
                )
            )

    # ---------------- Audits and findings ----------------
    audit_one = Audit(
        reference="TMP",
        title="Internal audit of tool control and calibration processes",
        scope="Tool crib issue and return records, calibration recall, shadow-board checks and supervisor oversight in Base Maintenance.",
        scheduled_date=days_ago(55).date(),
        completed_date=days_ago(35).date(),
        auditor_id=people["auditor"].id,
        status="completed",
        summary="Two findings were raised. The calibration recall reconciliation and tool-crib access records require corrective action.",
        created_at=days_ago(60),
        is_demo=True,
    )
    audit_two = Audit(
        reference="TMP",
        title="Hangar FOD prevention audit",
        scope="FOD receptacles, housekeeping, loose-item controls and shift handover records in the main hangar.",
        scheduled_date=(date.today() + timedelta(days=20)),
        auditor_id=people["auditor"].id,
        status="planned",
        created_at=days_ago(5),
        is_demo=True,
    )
    audit_three = Audit(
        reference="TMP",
        title="Line maintenance shift handover audit",
        scope="Shift handover completeness and communication of open maintenance tasks at the airport line station.",
        scheduled_date=days_ago(20).date(),
        completed_date=days_ago(15).date(),
        auditor_id=people["auditor"].id,
        status="completed",
        summary="Handover records sampled were complete. One improvement observation was discussed with the line supervisor.",
        created_at=days_ago(25),
        is_demo=True,
    )
    for audit in (audit_one, audit_two, audit_three):
        db.add(audit)
        db.flush()
        audit.reference = f"AUD-{audit.created_at.year}-{audit.id:04d}"

    finding_one.audit_id = audit_one.id
    db.add(finding_one)
    db.flush()
    finding_two = AuditFinding(
        audit_id=audit_one.id,
        description="Tool crib access log entries were incomplete for three sampled transactions.",
        severity="medium",
        status="open",
        created_at=days_ago(35),
        is_demo=True,
    )
    db.add(finding_two)
    db.flush()

    corrective = SafetyAction(
        reference="TMP",
        hazard_id=None,
        audit_finding_id=finding_one.id,
        title="Update tool-control audit checklist and reconciliation evidence",
        description="Revise the audit checklist to include system-to-physical calibration reconciliation and define the evidence to be retained for each quarterly check.",
        action_type="corrective",
        owner_id=people["safety_officer"].id,
        due_date=date.today() + timedelta(days=20),
        status="in_progress",
        progress=30,
        created_by_id=people["compliance"].id,
        created_at=days_ago(30),
        updated_at=days_ago(2),
        is_demo=True,
    )
    db.add(corrective)
    db.flush()
    corrective.reference = f"ACT-{corrective.created_at.year}-{corrective.id:04d}"
    finding_one.corrective_action_id = corrective.id
    actions["A7"] = corrective

    # ---------------- Safety promotion ----------------
    bulletins = [
        SafetyBulletin(
            title="FOD prevention: check every bay before every shift",
            summary="A reminder of the shared responsibility to remove loose items before aircraft movement.",
            content="Foreign object debris remains one of the most controllable risks in our hangar environment. Before every shift and before every aircraft movement, inspect the bay, tool crib exit and maintenance stands. Remove loose items immediately and record the finding. Report conditions that make FOD hard to control, such as poor housekeeping or inadequate receptacles. This is fictional demonstration content for the NileSky SMS prototype.",
            category="safety_alert",
            status="published",
            published_by_id=people["safety_manager"].id,
            published_at=days_ago(30),
            created_at=days_ago(31),
            is_demo=True,
        ),
        SafetyBulletin(
            title="Lesson learned: uncalibrated torque tools",
            summary="How a routine tool check prevented a potential airworthiness issue.",
            content="A torque wrench was found outside its calibration interval. The tool was quarantined and the recall process is being revised. Always check the calibration label before use and report any tool that appears overdue. The report was handled confidentially in the demonstration dataset. This is fictional demonstration content.",
            category="lesson_learned",
            status="published",
            published_by_id=people["safety_officer"].id,
            published_at=days_ago(25),
            created_at=days_ago(26),
            is_demo=True,
        ),
        SafetyBulletin(
            title="Winter operations awareness campaign",
            summary="Draft awareness material for seasonal line maintenance conditions.",
            content="Draft content for a future campaign covering cold-weather line maintenance, surface contamination and fatigue management. This draft is intentionally not visible to general employees until published.",
            category="bulletin",
            status="draft",
            created_at=days_ago(4),
            is_demo=True,
        ),
    ]
    db.add_all(bulletins)

    campaigns = [
        SafetyCampaign(
            title="Zero FOD week",
            description="A one-week awareness campaign with daily bay inspections, toolbox talks and FOD reporting targets.",
            start_date=date.today() - timedelta(days=10),
            end_date=date.today() + timedelta(days=10),
            status="active",
            owner_id=people["safety_manager"].id,
            created_at=days_ago(20),
            is_demo=True,
        ),
        SafetyCampaign(
            title="Human factors refresher series",
            description="A planned series of short briefings on situational awareness, distraction and schedule pressure in maintenance.",
            start_date=date.today() + timedelta(days=15),
            end_date=date.today() + timedelta(days=45),
            status="planned",
            owner_id=people["training"].id,
            created_at=days_ago(7),
            is_demo=True,
        ),
    ]
    db.add_all(campaigns)

    training_specs = [
        (people["maintenance_manager"], "Human Factors in Maintenance", 60, 305),
        (people["technician"], "FOD Prevention", 100, 265),
        (people["technician"], "Torque Tool Control", 400, -35),
        (people["supervisor"], "SMS Essentials for Supervisors", 30, 335),
        (people["safety_officer"], "Risk Assessment Workshop", 50, 315),
        (people["auditor"], "Internal Auditing Fundamentals", 90, 275),
        (people["line_tech"], "Line Maintenance Safety", 10, 355),
        (people["training"], "Safety Promotion Design", None, None),
    ]
    for user, course, completed_offset, expiry_offset in training_specs:
        db.add(
            TrainingRecord(
                user_id=user.id,
                course_name=course,
                provider="NileSky Training Centre (fictional)",
                completed_at=date.today() - timedelta(days=completed_offset) if completed_offset is not None else None,
                expiry_date=date.today() + timedelta(days=expiry_offset) if expiry_offset is not None else None,
                notes="Fictional demonstration training record." if completed_offset is not None else "Scheduled demonstration training.",
                created_by_id=people["training"].id,
                created_at=days_ago(completed_offset or 5),
                is_demo=True,
            )
        )

    # ---------------- Demonstration audit trail ----------------
    demo_logs = [
        (people["safety_manager"], "hazard.created", "hazard", hazards["H5"].id, f"Hazard {hazards['H5'].reference} created from a component shop lighting report", 70),
        (people["safety_manager"], "risk.initial_assessed", "hazard", hazards["H5"].id, f"Initial risk for {hazards['H5'].reference} assessed as high (20)", 68),
        (people["line_tech"], "report.created", "safety_report", reports["R3"].id, f"Report {reports['R3'].reference} submitted for review", 20),
        (people["safety_officer"], "action.evidence_submitted", "safety_action", actions["A3"].id, f"Evidence submitted for action {actions['A3'].reference}", 5),
        (people["supervisor"], "report.created", "safety_report", reports["R5"].id, f"Confidential report {reports['R5'].reference} submitted", 3),
        (people["component_tech"], "report.created", "safety_report", reports["R7"].id, f"Report {reports['R7'].reference} submitted for review", 2),
        (people["safety_officer"], "spi.measurement_recorded", "spi", 1, "Monthly SPI measurements recorded", 1),
    ]
    for actor, action, entity_type, entity_id, summary, offset in demo_logs:
        db.add(
            AuditLog(
                actor_id=actor.id,
                actor_name=actor.full_name,
                action=action,
                entity_type=entity_type,
                entity_id=str(entity_id),
                summary=summary,
                created_at=days_ago(offset),
            )
        )


def seed(db: Session, mode: str) -> dict:
    ensure_configuration(db)
    existing_operations = operational_count(db)
    if existing_operations:
        print(f"Seed skipped: {existing_operations} operational record(s) already exist. Existing data is preserved.")
        if not db.get(AppSetting, "data_mode"):
            set_mode(db, "demo" if db.scalar(select(func.count()).select_from(SafetyReport).where(SafetyReport.is_demo.is_(True))) else "clean")
        db.commit()
        return {"seeded": False, "operational_records": existing_operations}

    if mode == "demo":
        if not DEMO_PASSWORD:
            raise RuntimeError("Set DEMO_PASSWORD before creating demo accounts")
        ensure_demo_users(db)
        create_demo_records(db)
        set_mode(db, "demo")
    else:
        if not settings.initial_admin_password:
            raise RuntimeError("Set INITIAL_ADMIN_PASSWORD before creating the initial administrator")
        ensure_initial_admin(db)
        set_mode(db, "clean")
    db.commit()
    print(f"Initialized NileSky SMS in {mode} mode.")
    if mode == "demo":
        print("Demo users are documented in README.md. All operational records are fictional demonstration data.")
    else:
        print("Clean mode: initial administrator created from configured environment credentials.")
    return {"seeded": True, "mode": mode}


def main() -> None:
    parser = argparse.ArgumentParser(description="Initialize NileSky SMS data safely and idempotently.")
    parser.add_argument("--mode", choices=("demo", "clean"), default=settings.seed_mode)
    args = parser.parse_args()
    with SessionLocal() as db:
        seed(db, args.mode)


if __name__ == "__main__":
    main()
