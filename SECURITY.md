# Security

Please report a vulnerability privately, through **Security, Report a vulnerability** on this repository, and not in a public issue.

Distillery runs coding agents that execute commands. In Docker they work inside a container without root or Linux capabilities, and the studio listens on your own computer only. Without Docker they run as you. If you open the studio to a network, set `DISTILL_PASSWORD` and put HTTPS in front.
